/** Tanggal ditulis yyyy-mm-dd dan bulan yyyy-mm, supaya tidak bergeser karena zona waktu. */

const TIME_ZONE = "Asia/Jakarta";

export function todayInJakarta(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Menit dalam satu hari. */
export const DAY = 1440;

export const monthOf = (date: string): string => date.slice(0, 7);

export function isMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function daysInMonth(month: string): number {
  const [year = 0, monthNumber = 0] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
}

export function shiftMonth(month: string, by: number): string {
  const [year = 0, monthNumber = 0] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber - 1 + by, 1)).toISOString().slice(0, 7);
}

export function shiftDate(date: string, by: number): string {
  const moved = new Date(`${date}T00:00:00Z`);
  moved.setUTCDate(moved.getUTCDate() + by);
  return moved.toISOString().slice(0, 10);
}

/**
 * Bagian bulan sebelumnya yang setara dengan `month`. Bulan yang sudah lewat dibandingkan dengan sebulan penuh,
 * bulan berjalan dengan tanggal yang sama (`upTo`).
 */
export function comparableRange(month: string, upTo: string, today: string): { from: string; to: string } {
  const before = shiftMonth(month, -1);
  const length = daysInMonth(before);
  const lastDay = month < monthOf(today) ? length : Math.min(Number(upTo.slice(8)), length);
  return { from: `${before}-01`, to: `${before}-${String(lastDay).padStart(2, "0")}` };
}

/** Semua tanggal dari `from` sampai `to`, termasuk keduanya. */
export function dateRange(from: string, to: string): string[] {
  const dates: string[] = [];
  const cursor = new Date(`${from}T00:00:00Z`);
  while (cursor.toISOString().slice(0, 10) <= to) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

/** Menit sejak 00:00 di Jakarta. */
export function minutesInJakarta(now: Date = new Date()): number {
  const [hour = 0, minute = 0] = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(now).split(":").map(Number);
  return hour * 60 + minute;
}
