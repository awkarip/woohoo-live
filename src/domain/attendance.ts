/** Absensi dari mesin. Scan masuk dan pulang ditentukan dari jamnya, bukan dari tombol yang ditekan. */
import { DAY, isDate, shiftDate } from "./calendar";
import type { Checked } from "./finance-input";
import { parseClock } from "./parse-input";
import { fail } from "./parse-result";
import { latenessMinutes } from "./session";
import type { ActiveStatus, SessionStatus } from "./types";

/** Scan yang lebih dari 16 jam setelah scan masuk dianggap shift baru. */
const MAX_SHIFT = 16 * 60;
/** Scan berulang di depan mesin bukan scan pulang. */
const MIN_SHIFT = 30;
/** Jarak terjauh dari jadwal supaya scan malam bisa dianggap milik tanggal sebelah. */
const NEAR_SCHEDULE = 180;
/** Telat lebih dari ini kemungkinan lupa scan masuk, jadi harus dicek orang. */
const DOUBTFUL_LATE = 240;

export type PersonKind = "host" | "staff";

export interface AttendanceDevice {
  id: string;
  code: string;
  name: string;
  cloudId: string;
  webhookKey: string;
  status: Exclude<ActiveStatus, "PERLU KONFIRMASI">;
  /** Waktu ISO saat webhook terakhir diterima. */
  lastSeenAt: string | null;
}
export type DeviceInput = Pick<AttendanceDevice, "name" | "cloudId" | "status">;

export interface PersonRef {
  kind: PersonKind;
  personId: string;
}
export interface AttendancePin extends PersonRef {
  pin: string;
  scheduleMin: number | null;
}

/** `at` memakai jam mesin: "yyyy-mm-dd HH:mm". */
export interface Scan {
  pin: string;
  at: string;
}

export interface CorrectionInput {
  inMin: number;
  outMin: number | null;
  reason: string;
}
export interface AttendanceCorrection extends PersonRef, CorrectionInput {
  date: string;
}

/** Status hari tanpa kehadiran yang diisi orang. Hadir tidak ada di sini, karena berasal dari scan atau koreksi. */
export const DAY_MARKS = ["IZIN", "SAKIT", "TANPA KETERANGAN", "CUTI", "PUBLIC HOLIDAY"] as const;
export type DayMark = (typeof DAY_MARKS)[number];

/** `endMin` lebih kecil dari `startMin` berarti pulang besoknya. */
export interface ShiftPlan {
  startMin: number;
  endMin: number | null;
}

export interface AttendancePerson extends PersonRef {
  name: string;
  /** Yang ditampilkan, contoh "Tim Produksi". */
  division: string;
  pin: string | null;
  /** Jadwal biasa, dipakai kalau tanggal itu tidak ada di `schedules`. null di `schedules` berarti libur. */
  scheduleMin: number | null;
  schedules: Map<string, ShiftPlan | null>;
  /** Per tanggal. Status dari Absensi menang dari status di Input Live. */
  statuses: Map<string, SessionStatus | DayMark>;
}

export type AttendanceStatus = "HADIR" | "BELUM PULANG" | "PERLU DICEK";

export interface AttendanceRow extends PersonRef {
  date: string;
  scheduleMin: number | null;
  scheduleEndMin: number | null;
  inMin: number;
  outMin: number | null;
  workedMin: number | null;
  lateMin: number;
  /** Pulang sebelum jadwalnya. Selalu 0 untuk hari ini, karena scan terakhirnya bisa jadi cuma istirahat. */
  earlyMin: number;
  status: AttendanceStatus;
  hasScan: boolean;
  /** Alasan koreksi, atau null kalau jamnya asli dari mesin. */
  correction: string | null;
}

const toMinutes = (at: string): number => Date.parse(`${at.replace(" ", "T")}:00Z`) / 60_000;
const dateAt = (minutes: number): string => new Date(minutes * 60_000).toISOString().slice(0, 10);
const wrap = (minutes: number): number => ((minutes % DAY) + DAY) % DAY;

export function scheduleOn(person: AttendancePerson, date: string): ShiftPlan | null {
  const planned = person.schedules.get(date);
  if (planned !== undefined) return planned;
  return person.scheduleMin === null ? null : { startMin: person.scheduleMin, endMin: null };
}

/** Shift jam 23:45 yang discan 00:05 tetap milik tanggal sebelumnya, begitu juga sebaliknya. */
function workDate(person: AttendancePerson, start: number): string {
  const scanDate = dateAt(start);
  const candidates = [0, -1, 1].flatMap((offset) => {
    const date = shiftDate(scanDate, offset);
    const schedule = scheduleOn(person, date);
    if (schedule === null) return [];
    return [{ date, distance: Math.abs(start - toMinutes(`${date} 00:00`) - schedule.startMin) }];
  });
  const [nearest] = candidates.toSorted((a, b) => a.distance - b.distance);
  return nearest && nearest.distance <= NEAR_SCHEDULE ? nearest.date : scanDate;
}

/** Satu orang bisa punya beberapa shift. Kuncinya tanggal kerja. */
function shiftsOf(person: AttendancePerson, scans: number[]): Map<string, { start: number; end: number }> {
  const shifts: { start: number; end: number }[] = [];
  for (const time of scans.toSorted((a, b) => a - b)) {
    const current = shifts.at(-1);
    if (current && time - current.start <= MAX_SHIFT) current.end = time;
    else shifts.push({ start: time, end: time });
  }
  const byDate = new Map<string, { start: number; end: number }>();
  for (const shift of shifts) {
    const date = workDate(person, shift.start);
    const existing = byDate.get(date);
    if (existing) existing.end = shift.end;
    else byDate.set(date, shift);
  }
  return byDate;
}

interface AttendanceData {
  people: AttendancePerson[];
  scans: Scan[];
  corrections: AttendanceCorrection[];
  from: string;
  to: string;
  today: string;
}

/** Hanya tanggal yang ada scan atau koreksinya. Tidak ada scan bukan berarti tidak masuk. */
export function buildAttendance({ people, scans, corrections, from, to, today }: AttendanceData): AttendanceRow[] {
  const scansByPin = Map.groupBy(scans, (s) => s.pin);
  return people.flatMap((person) => {
    const { kind, personId } = person;
    const times = (person.pin === null ? [] : (scansByPin.get(person.pin) ?? [])).map((s) => toMinutes(s.at));
    const days = new Map<string, Pick<AttendanceRow, "inMin" | "outMin" | "correction" | "hasScan">>();
    for (const [date, { start, end }] of shiftsOf(person, times)) {
      days.set(date, { inMin: wrap(start), outMin: end - start >= MIN_SHIFT ? wrap(end) : null, correction: null, hasScan: true });
    }
    for (const c of corrections) {
      if (c.kind === kind && c.personId === personId) days.set(c.date, { inMin: c.inMin, outMin: c.outMin, correction: c.reason, hasScan: days.has(c.date) });
    }
    return [...days]
      .filter(([date]) => date >= from && date <= to)
      .map(([date, { inMin, outMin, correction, hasScan }]): AttendanceRow => {
        const plan = scheduleOn(person, date);
        const scheduleMin = plan?.startMin ?? null;
        const scheduleEndMin = plan?.endMin ?? null;
        const lateMin = latenessMinutes({ scheduleMin, checkInMin: inMin });
        // Selisih yang sama dengan telat, dibalik: jadwal pulang dikurangi jam pulang.
        const earlyMin = date >= today ? 0 : latenessMinutes({ scheduleMin: outMin, checkInMin: scheduleEndMin });
        const isDoubtful = correction === null && lateMin > DOUBTFUL_LATE;
        const open: AttendanceStatus = date >= today ? "BELUM PULANG" : "PERLU DICEK";
        return {
          kind,
          personId,
          date,
          scheduleMin,
          scheduleEndMin,
          inMin,
          outMin,
          workedMin: outMin === null ? null : wrap(outMin - inMin),
          lateMin,
          earlyMin,
          status: isDoubtful ? "PERLU DICEK" : outMin === null ? open : "HADIR",
          hasScan,
          correction,
        };
      });
  });
}

/** "TIDAK MASUK" ditemukan otomatis dan masih menunggu keterangan. Yang lain diisi orang. */
export const ABSENCE_STATUSES = [...DAY_MARKS, "TIDAK MASUK"] as const;
export type AbsenceStatus = (typeof ABSENCE_STATUSES)[number];

export interface AbsentDay extends PersonRef {
  date: string;
  status: AbsenceStatus;
}

interface AbsenceData {
  people: AttendancePerson[];
  rows: AttendanceRow[];
  scans: Scan[];
  from: string;
  to: string;
  today: string;
}

/**
 * Hari tanpa scan atau koreksi, dengan statusnya. Kalau belum ada status, yang dijadwalkan dianggap tidak masuk
 * mulai besoknya. Yang belum punya PIN dilewati. Begitu juga tanggal yang tidak ada scan siapa pun, karena
 * mesinnya kemungkinan mati.
 */
export function findAbsences({ people, rows, scans, from, to, today }: AbsenceData): AbsentDay[] {
  const recorded = new Set(rows.map((r) => `${r.personId} ${r.date}`));
  const machineDates = new Set(scans.map((s) => s.at.slice(0, 10)));
  return people.flatMap(({ kind, personId, pin, schedules, statuses }) =>
    [...new Set([...schedules.keys(), ...statuses.keys()])].flatMap((date): AbsentDay[] => {
      if (date < from || date > to || date > today || recorded.has(`${personId} ${date}`)) return [];
      const known = statuses.get(date);
      const mark = DAY_MARKS.find((m) => m === known);
      if (mark) return [{ kind, personId, date, status: mark }];
      const isMissed = !known && date < today && schedules.get(date) && pin !== null && machineDates.has(date);
      return isMissed ? [{ kind, personId, date, status: "TIDAK MASUK" }] : [];
    }),
  );
}

export const countAbsences = (absences: AbsentDay[], status: AbsenceStatus): number => absences.filter((a) => a.status === status).length;

/** Jam masuk yang cukup yakin untuk mengisi Input Live. Lupa scan pulang tidak masalah. */
export const reliableCheckIn = (row: AttendanceRow): number | null =>
  row.correction !== null || row.lateMin <= DOUBTFUL_LATE ? row.inMin : null;

export interface AttendanceSummary {
  days: number;
  lateDays: number;
  lateMin: number;
  earlyDays: number;
  earlyMin: number;
  workedMin: number;
  /** Hari yang jamnya masih perlu dicek. */
  needsCheck: number;
}

export function summarizeAttendance(rows: AttendanceRow[]): AttendanceSummary {
  const total: AttendanceSummary = { days: 0, lateDays: 0, lateMin: 0, earlyDays: 0, earlyMin: 0, workedMin: 0, needsCheck: 0 };
  for (const row of rows) {
    total.days += 1;
    if (row.lateMin > 0) total.lateDays += 1;
    total.lateMin += row.lateMin;
    if (row.earlyMin > 0) total.earlyDays += 1;
    total.earlyMin += row.earlyMin;
    total.workedMin += row.workedMin ?? 0;
    if (row.status === "PERLU DICEK") total.needsCheck += 1;
  }
  return total;
}

export interface UnknownPin {
  pin: string;
  scans: number;
  lastAt: string;
}

/** PIN yang scan tapi belum diketahui orangnya. */
export function findUnknownPins(scans: Scan[], pins: AttendancePin[]): UnknownPin[] {
  const known = new Set(pins.map((p) => p.pin));
  return [...Map.groupBy(scans.filter((s) => !known.has(s.pin)), (s) => s.pin)]
    .map(([pin, list]) => ({ pin, scans: list.length, lastAt: list.map((s) => s.at).toSorted().at(-1) ?? "" }))
    .toSorted((a, b) => a.pin.localeCompare(b.pin, "id", { numeric: true }));
}

// Isian ------------------------------------------------------------------------

const PIN = /^[0-9A-Za-z]{1,32}$/;
const MAX_IMPORT = 20_000;

/** Mesin mengirim "2026-12-01 08:05" atau "2026-12-01 08:05:59". null kalau tidak valid. */
export function parseScanTime(text: string): string | null {
  const match = /^(\d{4}-\d{2}-\d{2})[ T]([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(text.trim());
  return match?.[1] && isDate(match[1]) ? `${match[1]} ${match[2]}:${match[3]}` : null;
}

export function toScan(pin: string, time: string): Scan | null {
  const at = parseScanTime(time);
  // Nol di depan dibuang, karena 007 dan 7 adalah PIN yang sama di mesin.
  const clean = pin.trim().replace(/^0+(?=\d)/, "");
  return at && PIN.test(clean) ? { pin: clean, at } : null;
}

export function parsePersonRef(text: string): PersonRef | null {
  const match = /^(host|staff):(.+)$/.exec(text);
  return match?.[2] ? { kind: match[1] === "host" ? "host" : "staff", personId: match[2] } : null;
}

export function parseDevice(form: Record<keyof DeviceInput, string>): Checked<DeviceInput> {
  const name = form.name.trim();
  const cloudId = form.cloudId.trim();
  if (!name || name.length > 60) return fail("Isi nama mesin, paling panjang 60 huruf.");
  if (!/^[0-9A-Za-z_-]{3,64}$/.test(cloudId)) return fail("Cloud ID hanya berisi huruf dan angka, tanpa spasi.");
  return { ok: true, value: { name, cloudId, status: form.status === "NONAKTIF" ? "NONAKTIF" : "AKTIF" } };
}

/** `person` kosong berarti PIN dilepas. */
export function parsePin(form: Record<"pin" | "person" | "schedule", string>): Checked<{ pin: string; person: PersonRef | null; scheduleMin: number | null }> {
  const pin = form.pin.trim().replace(/^0+(?=\d)/, "");
  const schedule = parseClock(form.schedule);
  if (!PIN.test(pin)) return fail("Isi PIN sesuai nomor user di mesin.");
  if (!schedule.ok) return fail("Jadwal harus seperti 9:00.");
  const person = parsePersonRef(form.person);
  if (form.person && !person) return fail("Pilih orangnya lagi.");
  return { ok: true, value: { pin, person, scheduleMin: schedule.value } };
}

/** Jam masuk dan pulang yang kosong berarti koreksinya dihapus, hasilnya null. */
export function parseCorrection(form: Record<"checkIn" | "checkOut" | "reason", string>): Checked<CorrectionInput | null> {
  const checkIn = parseClock(form.checkIn);
  const checkOut = parseClock(form.checkOut);
  const reason = form.reason.trim();
  if (!checkIn.ok || !checkOut.ok) return fail("Jam harus seperti 8:05.");
  if (checkIn.value === null) return checkOut.value === null ? { ok: true, value: null } : fail("Isi jam masuknya juga.");
  if (checkIn.value === checkOut.value) return fail("Jam masuk dan pulang tidak boleh sama.");
  if (!reason) return fail("Isi alasannya, misalnya lupa scan pulang.");
  if (reason.length > 200) return fail("Alasan paling panjang 200 huruf.");
  return { ok: true, value: { inMin: checkIn.value, outMin: checkOut.value, reason } };
}

function readDateText(text: string): string | null {
  const iso = /(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/.exec(text);
  const local = /(?<!\d)(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?!\d)/.exec(text);
  const date = iso ? iso[0] : local ? `${local[3]}-${local[2]?.padStart(2, "0")}-${local[1]?.padStart(2, "0")}` : "";
  return isDate(date) ? date : null;
}

/**
 * Tabel yang ditempel dari file mesin: PIN di kolom pertama, lalu tanggal dan satu atau beberapa jam.
 * Tanggal dibaca hari/bulan/tahun. Baris judul dilewati, baris lain yang tidak terbaca ditolak.
 */
export function parseScanText(text: string): Checked<Scan[]> {
  const scans = new Map<string, Scan>();
  let isFirst = true;
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    const isHeading = isFirst && !readDateText(line) && !/\d:\d/.test(line);
    isFirst = false;
    if (isHeading) continue;
    const [pin = ""] = line.trim().split(/[\t;,]|\s+/);
    const date = readDateText(line);
    const times = [...line.matchAll(/(?<![\d:])(\d{1,2}):([0-5]\d)(?::[0-5]\d)?(?![\d:])/g)].map((m) => `${m[1]?.padStart(2, "0")}:${m[2]}`);
    const found = date ? times.map((time) => toScan(pin.replace(/^["']|["']$/g, ""), `${date} ${time}`)) : [];
    if (found.length === 0 || found.includes(null)) {
      return fail(`Baris ${index + 1} tidak terbaca. Urutannya PIN, tanggal, lalu jam. Contoh: 5  31/12/2026  08:05  17:10`);
    }
    for (const scan of found) if (scan) scans.set(`${scan.pin} ${scan.at}`, scan);
    if (scans.size > MAX_IMPORT) return fail("Terlalu banyak. Tempel per bulan.");
  }
  return scans.size > 0 ? { ok: true, value: [...scans.values()] } : fail("Tempel dulu datanya.");
}
