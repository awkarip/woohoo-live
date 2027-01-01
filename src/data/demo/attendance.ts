/** Absensi di mode contoh. */
import { todayInJakarta } from "@/domain/calendar";
import type { AttendancePin, PersonRef, Scan } from "@/domain/attendance";
import { canSeeFinance } from "@/domain/finance";
import { cellKey, type Schedule } from "@/domain/schedule";
import type { AttendanceSource } from "../attendance-source";
import type { Viewer } from "../viewer";
import { demoAgencies, type DemoAgency } from "./seed";
import { agencyOf, isReadOnly, lockedMonth, NOT_FOUND, READ_ONLY } from "./store";

const canSee = (viewer: Viewer, person: PersonRef) => person.kind === "host" || canSeeFinance(viewer.role);
const visiblePins = (viewer: Viewer): AttendancePin[] => agencyOf(viewer).attendance.pins.filter((p) => canSee(viewer, p));
const exists = (agency: DemoAgency, { kind, personId }: PersonRef) =>
  (kind === "host" ? agency.hosts : agency.staff).some((p) => p.id === personId);

function addNew(agency: DemoAgency, scans: Scan[]): number {
  const known = new Set(agency.attendance.scans.map((s) => `${s.pin} ${s.at}`));
  const added = scans.filter((s) => {
    const key = `${s.pin} ${s.at}`;
    return !known.has(key) && known.add(key);
  });
  agency.attendance.scans.push(...added);
  return added.length;
}

export const demoAttendance: AttendanceSource = {
  async listDevices(viewer) {
    return canSeeFinance(viewer.role) ? agencyOf(viewer).attendance.devices : [];
  },
  async saveDevice(viewer, id, input, webhookKey) {
    if (isReadOnly()) return READ_ONLY;
    const { id: agencyId, attendance } = agencyOf(viewer);
    const { devices } = attendance;
    if (devices.some((d) => d.id !== id && d.cloudId === input.cloudId)) return { ok: false, error: "Mesin dengan Cloud ID ini sudah ada di daftar." };
    if (!id) {
      const number = devices.length + 1;
      const code = `M${String(number).padStart(2, "0")}`;
      devices.push({ ...input, id: `${agencyId}-m${number}`, code, webhookKey: `${agencyId}-kunci-${number}`, lastSeenAt: null });
      return { ok: true };
    }
    const device = devices.find((d) => d.id === id);
    if (!device) return NOT_FOUND;
    Object.assign(device, input, webhookKey ? { webhookKey } : {});
    return { ok: true };
  },
  async listPins(viewer) {
    return visiblePins(viewer);
  },
  async savePin(viewer, pin, person, scheduleMin) {
    if (isReadOnly()) return READ_ONLY;
    const agency = agencyOf(viewer);
    const { pins } = agency.attendance;
    if (person && !exists(agency, person)) return NOT_FOUND;
    if (person && pins.some((p) => p.pin !== pin && p.personId === person.personId)) {
      return { ok: false, error: "Orang ini sudah punya PIN lain. Lepas dulu PIN lamanya." };
    }
    agency.attendance.pins = [...pins.filter((p) => p.pin !== pin), ...(person ? [{ ...person, pin, scheduleMin }] : [])];
    return { ok: true };
  },
  async listScans(viewer, from, to) {
    const { scans } = agencyOf(viewer).attendance;
    const inRange = scans.filter((s) => s.at.slice(0, 10) >= from && s.at.slice(0, 10) <= to);
    if (canSeeFinance(viewer.role)) return inRange;
    const allowed = new Set(visiblePins(viewer).map((p) => p.pin));
    return inRange.filter((s) => allowed.has(s.pin));
  },
  async addScans(viewer, scans) {
    if (isReadOnly()) return { ok: false, error: "Mode contoh ini hanya untuk dilihat, jadi tidak bisa menyimpan." };
    return { ok: true, added: addNew(agencyOf(viewer), scans) };
  },
  async listCorrections(viewer, from, to) {
    return agencyOf(viewer).attendance.corrections.filter((c) => canSee(viewer, c) && c.date >= from && c.date <= to);
  },
  async saveCorrection(viewer, person, date, input) {
    if (isReadOnly()) return READ_ONLY;
    const agency = agencyOf(viewer);
    if (!canSee(viewer, person) || !exists(agency, person)) return NOT_FOUND;
    const locked = lockedMonth(agency, date);
    if (locked) return locked;
    const others = agency.attendance.corrections.filter((c) => c.personId !== person.personId || c.date !== date);
    agency.attendance.corrections = input ? [...others, { ...person, date, ...input }] : others;
    return { ok: true };
  },
  async listSchedules(viewer, from, to) {
    return agencyOf(viewer).attendance.schedules.filter((s) => canSee(viewer, s) && s.date >= from && s.date <= to);
  },
  async saveSchedules(viewer, changes) {
    if (isReadOnly()) return READ_ONLY;
    const agency = agencyOf(viewer);
    if (changes.some((c) => !canSee(viewer, c) || !exists(agency, c))) return NOT_FOUND;
    const locked = lockedMonth(agency, ...changes.map((c) => c.date));
    if (locked) return locked;
    const changed = new Set(changes.map((c) => cellKey(c.personId, c.date)));
    const kept = agency.attendance.schedules.filter((s) => !changed.has(cellKey(s.personId, s.date)));
    const current = new Map(agency.attendance.schedules.map((s) => [cellKey(s.personId, s.date), s]));
    const added = changes.flatMap(({ value, ...c }): Schedule[] => {
      if (value === "clear") return [];
      if (value === "off") return [{ ...c, plan: null, mark: null }];
      if (typeof value !== "string") return [{ ...c, plan: value, mark: null }];
      const old = current.get(cellKey(c.personId, c.date));
      if (value !== "unmark") return [{ ...c, plan: old?.plan ?? null, mark: value }];
      return old && (old.plan || !old.mark) ? [{ ...old, mark: null }] : [];
    });
    agency.attendance.schedules = [...kept, ...added];
    return { ok: true };
  },
  async listDayColors(viewer, from, to) {
    return agencyOf(viewer).attendance.dayColors.filter((d) => d.date >= from && d.date <= to);
  },
  async saveDayColors(viewer, dates, color) {
    if (isReadOnly()) return READ_ONLY;
    const { attendance } = agencyOf(viewer);
    const others = attendance.dayColors.filter((d) => !dates.includes(d.date));
    attendance.dayColors = color ? [...others, ...dates.map((date) => ({ date, color }))] : others;
    return { ok: true };
  },
  async receiveScans(key, cloudId, scans) {
    if (isReadOnly()) return null;
    const matches = (d: DemoAgency["attendance"]["devices"][number]) => d.webhookKey === key && d.cloudId === cloudId && d.status === "AKTIF";
    const agency = demoAgencies(todayInJakarta()).find((a) => a.attendance.devices.some(matches));
    const device = agency?.attendance.devices.find(matches);
    if (!agency || !device) return null;
    device.lastSeenAt = new Date().toISOString();
    return addNew(agency, scans);
  },
};
