/** Warna isi kotak jadwal. Dipakai di layar dan di gambar JPG, supaya keduanya selalu sama. */
import type { DayMark } from "@/domain/attendance";
import { MARK_CODES, OFF_LABEL, parseCell } from "@/domain/schedule";

export interface CellTone {
  fill: string;
  ink: string;
  /** Untuk keterangan warna. */
  legend: string;
  /** Ditulis di gambar menggantikan kodenya. */
  imageText: string;
}

export const INK = "#16161d";
const OFF: CellTone = { fill: "#d9d9de", ink: INK, legend: "Libur", imageText: "LIBUR" };
const MARKS: Record<DayMark, CellTone> = {
  IZIN: { fill: "#bcd9ff", ink: INK, legend: "Izin", imageText: "IZIN" },
  SAKIT: { fill: "#ffe680", ink: INK, legend: "Sakit", imageText: "SAKIT" },
  "TANPA KETERANGAN": { fill: "#ffb27a", ink: INK, legend: "Tanpa keterangan", imageText: "TANPA KET." },
  CUTI: { fill: "#c5e8a8", ink: INK, legend: "Cuti", imageText: "CUTI" },
  "PUBLIC HOLIDAY": { fill: "#d71f3f", ink: "#ffffff", legend: "Public holiday", imageText: "PUBLIC HOLIDAY" },
};

/** Hanya yang bukan hari kerja biasa yang berwarna, supaya cepat kelihatan. Jam, kosong, dan yang tidak terbaca null. */
export function toneOf(text: string): CellTone | null {
  const cell = parseCell(text);
  if (!cell.ok || cell.value === "clear" || cell.value === "unmark") return null;
  if (cell.value === "off") return OFF;
  return typeof cell.value === "string" ? MARKS[cell.value] : null;
}

/** Keterangan di layar, lengkap dengan kode yang diketik. */
export const LEGEND: { code: string; tone: CellTone }[] = [
  { code: OFF_LABEL, tone: OFF },
  ...(["CUTI", "PUBLIC HOLIDAY", "IZIN", "SAKIT", "TANPA KETERANGAN"] as const).map((mark) => ({ code: MARK_CODES[mark], tone: MARKS[mark] })),
];
