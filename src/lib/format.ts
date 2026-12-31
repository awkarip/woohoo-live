/** Format tampilan bahasa Indonesia. */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const whole = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

export const formatNumber = (value: number): string => whole.format(Math.round(value));

export const formatRupiah = (value: number): string =>
  `${Math.round(value) < 0 ? "-" : ""}Rp${formatNumber(Math.abs(value))}`;

/** Menit menjadi `8:05`. Durasi boleh lebih dari 24 jam. */
export const formatMinutes = (minutes: number): string =>
  `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;

export function formatDay(date: string): string {
  return `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`;
}

export const formatDate = (date: string): string => `${formatDay(date)} ${date.slice(0, 4)}`;

/** `2026-12` menjadi `Des 2026`. */
export const formatMonth = (month: string): string => `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;

/** `TANPA KETERANGAN` menjadi `Tanpa keterangan`. */
export const formatLabel = (value: string): string => value.charAt(0) + value.slice(1).toLowerCase();