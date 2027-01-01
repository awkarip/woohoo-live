/** Jadwal host dan karyawan per minggu. Kotak diisi jam masuk, "L" untuk libur, atau kosong kalau belum dijadwalkan. */
import { DAY_MARKS, type DayMark, type PersonRef, type ShiftPlan } from "./attendance";
import { dateRange, shiftDate } from "./calendar";
import { parseClock } from "./parse-input";

export const OFF_LABEL = "L";
const OFF_WORDS = ["l", "libur", "off"];

/** Kode pendek supaya muat di kotak jadwal. */
export const MARK_CODES: Record<DayMark, string> = { IZIN: "I", SAKIT: "S", "TANPA KETERANGAN": "TK", CUTI: "C", "PUBLIC HOLIDAY": "PH" };

const findMark = (text: string): DayMark | undefined =>
  DAY_MARKS.find((mark) => mark === text || MARK_CODES[mark] === text);

/** `plan` null berarti libur, kecuali ada `mark`. Jam yang sudah dijadwalkan tetap disimpan di balik `mark`. */
export interface Schedule extends PersonRef {
  date: string;
  plan: ShiftPlan | null;
  mark: DayMark | null;
}

/** "clear" mengosongkan jadwalnya. "unmark" hanya menghapus statusnya, jadi jam di baliknya dipakai lagi. */
export interface ScheduleChange extends PersonRef {
  date: string;
  value: ShiftPlan | DayMark | "off" | "clear" | "unmark";
}

/** Warna kepala kolom hari, dipilih sendiri. Tidak ada artinya selain tampilan. */
export const DAY_COLORS = ["HITAM", "MERAH", "ORANYE", "KUNING", "HIJAU", "BIRU", "UNGU"] as const;
export type DayColor = (typeof DAY_COLORS)[number];

/** Senin sampai Minggu dari minggu yang berisi `date`. */
export function weekOf(date: string): string[] {
  const weekday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  const monday = shiftDate(date, -weekday);
  return dateRange(monday, shiftDate(monday, 6));
}

export type ParsedCell = { ok: true; value: ScheduleChange["value"] } | { ok: false };

export function parseCell(text: string): ParsedCell {
  if (OFF_WORDS.includes(text.trim().toLowerCase())) return { ok: true, value: "off" };
  const mark = findMark(text.trim().toUpperCase());
  if (mark) return { ok: true, value: mark };
  if (!text.trim()) return { ok: true, value: "clear" };
  const start = parseClock(text);
  return start.ok && start.value !== null ? { ok: true, value: { startMin: start.value, endMin: null } } : { ok: false };
}

export const cellKey = (personId: string, date: string): string => `${personId} ${date}`;
