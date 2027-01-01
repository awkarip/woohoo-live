"use server";

import { randomBytes } from "node:crypto";
import { z } from "zod";
import { DAY_MARKS, parseCorrection, parseDevice, parsePersonRef, parsePin, parseScanText, type Scan } from "@/domain/attendance";
import { isDate, shiftDate, todayInJakarta } from "@/domain/calendar";
import { canSeeFinance } from "@/domain/finance";
import type { FormState } from "@/domain/form-state";
import { FingerspotError, fetchScans } from "@/lib/fingerspot";
import { formatLabel } from "@/lib/format";
import { failure, finish, INVALID, OWNER_ONLY } from "./action-result";
import { currentSource } from "./current-source";
import { getViewer, requireAccess, type Viewer } from "./viewer";

const text = z.string().max(400);
const deviceForm = z.object({ id: text, name: text, cloudId: text, status: text, renewKey: text });
const pinForm = z.object({ pin: text, person: text, schedule: text });
const statusForm = z.object({ status: z.enum(["AUTO", "HADIR", ...DAY_MARKS]), person: text, date: text.refine(isDate), checkIn: text, checkOut: text, reason: text });
const pullForm = z.object({ deviceId: text.min(1), from: text.refine(isDate), to: text.refine(isDate) });

/** Fingerspot hanya menyimpan 60 hari terakhir. */
const KEPT_DAYS = 60;
const MAX_PULL_DAYS = 31;

async function addScans(viewer: Viewer, scans: Scan[], source: "api" | "import"): Promise<FormState> {
  const result = await currentSource().addScans(viewer, scans, source);
  if (!result.ok) return failure(result.error);
  const skipped = scans.length - result.added;
  return finish({ ok: true }, `${result.added} scan baru masuk${skipped > 0 ? `, ${skipped} sudah ada` : ""}.`);
}

export async function saveDevice(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = deviceForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const device = parseDevice(fields.data);
  if (!device.ok) return failure(device.error);
  const id = fields.data.id || null;
  const key = id && fields.data.renewKey === "yes" ? randomBytes(32).toString("hex") : null;
  return finish(await currentSource().saveDevice(viewer, id, device.value, key), `${device.value.name} tersimpan.`);
}

export async function savePin(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = pinForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const parsed = parsePin(fields.data);
  if (!parsed.ok) return failure(parsed.error);
  const { pin, person, scheduleMin } = parsed.value;
  return finish(await currentSource().savePin(viewer, pin, person, scheduleMin), person ? `PIN ${pin} tersimpan.` : `PIN ${pin} dilepas.`);
}

/** Satu orang di satu tanggal: hadir dengan jam yang diisi sendiri, tidak hadir dengan statusnya, atau ikut mesin lagi. */
export async function saveDayStatus(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireAccess("live");
  const fields = statusForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const { status, date } = fields.data;
  const person = parsePersonRef(fields.data.person);
  if (!person) return INVALID;
  if (person.kind === "staff" && !canSeeFinance(viewer.role)) return OWNER_ONLY;
  if (date > todayInJakarta()) return failure("Tanggalnya belum lewat. Cuti dan public holiday bisa diisi di Jadwal.");
  const correction = status === "HADIR" ? parseCorrection(fields.data) : { ok: true as const, value: null };
  if (!correction.ok) return failure(correction.error);
  if (status === "HADIR" && !correction.value) return failure("Isi jam masuknya.");
  const mark = status === "HADIR" || status === "AUTO" ? null : status;
  const source = currentSource();
  const corrected = await source.saveCorrection(viewer, person, date, correction.value);
  if (!corrected.ok) return failure(corrected.error);
  const marked = await source.saveSchedules(viewer, [{ ...person, date, value: mark ?? "unmark" }]);
  return finish(marked, status === "AUTO" ? "Statusnya mengikuti mesin lagi." : `Status ${formatLabel(status).toLowerCase()} tersimpan.`);
}

export async function importScans(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const table = z.string().max(900_000).safeParse(form.get("table"));
  if (!table.success) return failure("Terlalu banyak. Tempel per bulan.");
  const scans = parseScanText(table.data);
  if (!scans.ok) return failure(scans.error);
  if (scans.value.some((s) => s.at.slice(0, 10) > todayInJakarta())) return failure("Ada tanggal yang belum lewat. Pastikan urutannya hari/bulan/tahun.");
  return addScans(viewer, scans.value, "import");
}

export async function pullScans(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = pullForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return failure("Isi tanggalnya dulu.");
  const { deviceId, from, to } = fields.data;
  const today = todayInJakarta();
  if (from > to || to > today) return failure("Tanggal akhirnya harus setelah tanggal awal, dan paling jauh hari ini.");
  if (from < shiftDate(today, -KEPT_DAYS)) return failure(`Fingerspot hanya menyimpan ${KEPT_DAYS} hari terakhir. Untuk yang lebih lama, tempel dari file.`);
  if (to >= shiftDate(from, MAX_PULL_DAYS)) return failure(`Paling banyak ${MAX_PULL_DAYS} hari sekali tarik.`);
  const token = process.env.FINGERSPOT_API_TOKEN;
  if (!token) return failure("Token Fingerspot belum diisi di server. Sementara ini, tempel datanya dari file.");
  const device = (await currentSource().listDevices(viewer)).find((d) => d.id === deviceId);
  if (!device) return INVALID;
  try {
    return await addScans(viewer, await fetchScans(token, device.cloudId, from, to), "api");
  } catch (error) {
    if (error instanceof FingerspotError) return failure(error.message);
    throw error;
  }
}
