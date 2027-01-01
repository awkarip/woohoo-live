/** Absensi dari Supabase. */
import { z } from "zod";
import { DAY_MARKS, type AttendanceCorrection, type AttendanceDevice, type AttendancePin, type DayMark, type PersonRef } from "@/domain/attendance";
import { shiftDate } from "@/domain/calendar";
import { DAY_COLORS, type Schedule, type ScheduleChange } from "@/domain/schedule";
import { createDataClient } from "@/lib/supabase/server";
import type { AttendanceSource } from "../attendance-source";
import { COUNT, fetchAll } from "./fetch-all";
import { callSave, saveRow } from "./save-row";

const BATCH = 500;

const deviceRow = z
  .object({
    id: z.string(),
    code: z.string(),
    name: z.string(),
    cloud_id: z.string(),
    webhook_key: z.string(),
    status: z.enum(["AKTIF", "NONAKTIF"]),
    last_seen_at: z.string().nullable(),
  })
  .transform(({ cloud_id, webhook_key, last_seen_at, ...row }): AttendanceDevice => ({
    ...row, cloudId: cloud_id, webhookKey: webhook_key, lastSeenAt: last_seen_at,
  }));

const person = { host_id: z.string().nullable(), staff_id: z.string().nullable() };
const refOf = (row: { host_id: string | null; staff_id: string | null }): PersonRef => ({
  kind: row.host_id ? "host" : "staff",
  personId: row.host_id ?? row.staff_id ?? "",
});
const pinRow = z
  .object({ ...person, pin: z.string(), schedule_min: z.number().nullable() })
  .transform((row): AttendancePin => ({ ...refOf(row), pin: row.pin, scheduleMin: row.schedule_min }));
const scanRow = z
  .object({ pin: z.string(), scanned_at: z.string() })
  .transform((row) => ({ pin: row.pin, at: row.scanned_at.slice(0, 16).replace("T", " ") }));
const correctionRow = z
  .object({ ...person, work_date: z.string(), in_min: z.number(), out_min: z.number().nullable(), reason: z.string() })
  .transform((row): AttendanceCorrection => ({
    ...refOf(row), date: row.work_date, inMin: row.in_min, outMin: row.out_min, reason: row.reason,
  }));

const scheduleRow = z
  .object({ ...person, work_date: z.string(), start_min: z.number().nullable(), end_min: z.number().nullable(), mark: z.enum(DAY_MARKS).nullable() })
  .transform((row): Schedule => ({
    ...refOf(row), date: row.work_date, plan: row.start_min === null ? null : { startMin: row.start_min, endMin: row.end_min }, mark: row.mark,
  }));

const dayColorRow = z
  .object({ work_date: z.string(), color: z.enum(DAY_COLORS) })
  .transform((row) => ({ date: row.work_date, color: row.color }));

function cellKind(value: ScheduleChange["value"]): { kind: string; mark: DayMark | null } {
  if (typeof value !== "string") return { kind: "start", mark: null };
  const mark = DAY_MARKS.find((m) => m === value) ?? null;
  return { kind: mark ? "mark" : value, mark };
}

const personArgs = (ref: PersonRef | null) => ({
  p_host_id: ref?.kind === "host" ? ref.personId : null,
  p_staff_id: ref?.kind === "staff" ? ref.personId : null,
});

export const supabaseAttendance: AttendanceSource = {
  async listDevices(viewer) {
    const supabase = await createDataClient();
    const data = await fetchAll("mesin absensi", (from, to) =>
      supabase
        .from("attendance_devices")
        .select("id, code, name, cloud_id, webhook_key, status, last_seen_at", COUNT)
        .eq("agency_id", viewer.agencyId)
        .order("code")
        .range(from, to),
    );
    return z.array(deviceRow).parse(data);
  },

  async saveDevice(viewer, id, { cloudId: cloud_id, ...values }, webhookKey) {
    const duplicateMessage = "Mesin dengan Cloud ID ini sudah ada di daftar.";
    const base = { ...values, cloud_id };
    const row = webhookKey ? { ...base, webhook_key: webhookKey } : base;
    return saveRow(await createDataClient(), viewer, { table: "attendance_devices", id, values: row, duplicateMessage });
  },

  async listPins(viewer) {
    const supabase = await createDataClient();
    const data = await fetchAll("PIN absensi", (from, to) =>
      supabase
        .from("attendance_pins")
        .select("pin, host_id, staff_id, schedule_min", COUNT)
        .eq("agency_id", viewer.agencyId)
        .order("pin")
        .range(from, to),
    );
    return z.array(pinRow).parse(data);
  },

  async savePin(viewer, pin, ref, scheduleMin) {
    return callSave(await createDataClient(), "save_attendance_pin", {
      p_agency_id: viewer.agencyId, p_pin: pin, ...personArgs(ref), p_schedule_min: scheduleMin,
    });
  },

  async listScans(viewer, from, to) {
    const supabase = await createDataClient();
    const data = await fetchAll("scan absensi", (first, last) =>
      supabase
        .from("attendance_scans")
        .select("pin, scanned_at", COUNT)
        .eq("agency_id", viewer.agencyId)
        .gte("scanned_at", from)
        .lt("scanned_at", shiftDate(to, 1))
        .order("scanned_at")
        .order("pin")
        .range(first, last),
    );
    return z.array(scanRow).parse(data);
  },

  async addScans(viewer, scans, source) {
    const supabase = await createDataClient();
    let added = 0;
    for (let i = 0; i < scans.length; i += BATCH) {
      const rows = scans.slice(i, i + BATCH).map((s) => ({ agency_id: viewer.agencyId, pin: s.pin, scanned_at: s.at, source }));
      const { data, error } = await supabase
        .from("attendance_scans")
        .upsert(rows, { onConflict: "agency_id,pin,scanned_at", ignoreDuplicates: true })
        .select("pin");
      if (error) throw new Error(`Gagal menyimpan scan absensi: ${error.message}`);
      added += data.length;
    }
    return { ok: true, added };
  },

  async listCorrections(viewer, from, to) {
    const supabase = await createDataClient();
    const data = await fetchAll("koreksi absensi", (first, last) =>
      supabase
        .from("attendance_corrections")
        .select("host_id, staff_id, work_date, in_min, out_min, reason", COUNT)
        .eq("agency_id", viewer.agencyId)
        .gte("work_date", from)
        .lte("work_date", to)
        .order("work_date")
        .order("id")
        .range(first, last),
    );
    return z.array(correctionRow).parse(data);
  },

  async saveCorrection(viewer, ref, date, input) {
    return callSave(await createDataClient(), "save_attendance_correction", {
      p_agency_id: viewer.agencyId,
      ...personArgs(ref),
      p_date: date,
      p_in_min: input?.inMin ?? null,
      p_out_min: input?.outMin ?? null,
      p_reason: input?.reason ?? null,
    });
  },

  async listSchedules(viewer, from, to) {
    const supabase = await createDataClient();
    const data = await fetchAll("jadwal", (first, last) =>
      supabase
        .from("attendance_schedules")
        .select("host_id, staff_id, work_date, start_min, end_min, mark", COUNT)
        .eq("agency_id", viewer.agencyId)
        .gte("work_date", from)
        .lte("work_date", to)
        .order("work_date")
        .order("id")
        .range(first, last),
    );
    return z.array(scheduleRow).parse(data);
  },

  async saveSchedules(viewer, changes) {
    const cells = changes.map(({ kind, personId, date, value }) => ({
      host_id: kind === "host" ? personId : null,
      staff_id: kind === "staff" ? personId : null,
      work_date: date,
      ...cellKind(value),
      start_min: typeof value === "string" ? null : value.startMin,
      end_min: typeof value === "string" ? null : value.endMin,
    }));
    return callSave(await createDataClient(), "save_attendance_schedules", { p_agency_id: viewer.agencyId, p_cells: cells });
  },

  async listDayColors(viewer, from, to) {
    const supabase = await createDataClient();
    const data = await fetchAll("warna hari", (first, last) =>
      supabase
        .from("schedule_day_colors")
        .select("work_date, color", COUNT)
        .eq("agency_id", viewer.agencyId)
        .gte("work_date", from)
        .lte("work_date", to)
        .order("work_date")
        .range(first, last),
    );
    return z.array(dayColorRow).parse(data);
  },

  async saveDayColors(viewer, dates, color) {
    return callSave(await createDataClient(), "save_schedule_day_colors", { p_agency_id: viewer.agencyId, p_dates: dates, p_color: color });
  },

  async receiveScans(key, cloudId, scans) {
    const supabase = await createDataClient();
    const { data, error } = await supabase.rpc("receive_attendance_scans", { p_key: key, p_cloud_id: cloudId, p_scans: scans });
    if (error) throw new Error(`Gagal menyimpan scan dari mesin: ${error.message}`);
    return z.number().nullable().parse(data);
  },
};
