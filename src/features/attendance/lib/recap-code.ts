/** Kode satu huruf untuk rekap per tanggal. Yang juga ada di jadwal memakai kode dan warna yang sama. */
import type { RecapDay } from "@/domain/attendance-recap";
import { formatDay, formatLabel, formatMinutes, formatWeekday } from "@/lib/format";
import { INK, LEGEND } from "./cell-tone";

export interface RecapCode {
  code: string;
  label: string;
  fill: string;
  ink: string;
}

const PRESENT: RecapCode = { code: "H", label: "Hadir", fill: "#ffffff", ink: INK };
const LATE: RecapCode = { code: "T", label: "Hadir, telat", fill: "#fff0f3", ink: "#c41a3d" };
const CHECK: RecapCode = { code: "?", label: "Hadir, perlu dicek", fill: "#fff8e8", ink: "#96500a" };
const MISSED: RecapCode = { code: "X", label: "Tidak masuk", fill: "#16161d", ink: "#ffffff" };
const PLANNED = LEGEND.map(({ code, tone }): RecapCode => ({ code, label: tone.legend, fill: tone.fill, ink: tone.ink }));

export const RECAP_LEGEND: RecapCode[] = [PRESENT, LATE, CHECK, ...PLANNED, MISSED];

export function recapCode({ status, row }: RecapDay): RecapCode | null {
  if (status === null) return null;
  if (status === "TIDAK MASUK") return MISSED;
  if (status === "PERLU DICEK") return CHECK;
  if (row) return row.lateMin > 0 ? LATE : PRESENT;
  const label = formatLabel(status);
  return PLANNED.find((c) => c.label === label) ?? { code: status.slice(0, 1), label, fill: "#ffffff", ink: INK };
}

/** Warna di layar. Yang putih, merah muda, dan hitam ikut mode gelap. Excel tetap memakai warna aslinya. */
export function screenTone(code: RecapCode): { background: string; color: string } {
  if (code.label === LATE.label) return { background: "var(--color-danger-soft)", color: "var(--color-danger)" };
  if (code.label === CHECK.label) return { background: "var(--color-warn-soft)", color: "var(--color-warn)" };
  if (code.label === MISSED.label) return { background: "var(--color-ink)", color: "var(--color-page)" };
  if (code.fill === PRESENT.fill) return { background: "var(--color-card)", color: "var(--color-ink)" };
  return { background: code.fill, color: code.ink };
}

/** Untuk tooltip dan pembaca layar. Contoh "Sel 29 Des: Hadir, telat 15 menit, masuk 7:15, pulang 13:06". */
export function describeDay(day: RecapDay): string {
  const code = recapCode(day);
  const late = day.row?.lateMin ? ` ${day.row.lateMin} menit` : "";
  const hours = day.row ? `, masuk ${formatMinutes(day.row.inMin)}${day.row.outMin === null ? "" : `, pulang ${formatMinutes(day.row.outMin)}`}` : "";
  return `${formatWeekday(day.date)} ${formatDay(day.date)}: ${code ? code.label + (code === LATE ? late : "") : "Tidak ada data"}${hours}`;
}
