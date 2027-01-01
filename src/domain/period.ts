/** Periode laporan: satu hari, 7 hari, sebulan, atau rentang pilihan sendiri. */
import { comparableRange, dateRange, daysInMonth, isDate, isMonth, monthOf, shiftDate, shiftMonth } from "./calendar";
import { netCash, sumCash } from "./finance";
import type { CashTransaction } from "./types";

export const PERIODS = ["day", "week", "month", "custom"] as const;
export type PeriodKind = (typeof PERIODS)[number];

export interface DateSpan {
  from: string;
  to: string;
}

export interface Period extends DateSpan {
  kind: PeriodKind;
}

/** Lebih dari ini terlalu berat untuk dibuka sekaligus. */
export const MAX_DAYS = 366;

const wholeMonth = (month: string): DateSpan => ({ from: `${month}-01`, to: `${month}-${daysInMonth(month)}` });
export const spanDays = ({ from, to }: DateSpan): number => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;

interface PeriodChoice {
  kind: PeriodKind;
  month: string;
  date: string;
  from: string;
  to: string;
}

/** Pilihan yang kosong atau salah diganti dengan bulan `fallback`. Hari dan 7 hari berakhir di `date`. */
export function resolvePeriod({ kind, ...choice }: PeriodChoice, fallback: string, today: string): Period {
  const month = isMonth(choice.month) ? choice.month : fallback;
  const whole = wholeMonth(month);
  const lastDay = today >= whole.from && today <= whole.to ? today : whole.to;
  const date = isDate(choice.date) ? choice.date : lastDay;
  if (kind === "day") return { kind, from: date, to: date };
  if (kind === "week") return { kind, from: shiftDate(date, -6), to: date };
  if (kind === "month") return { kind, ...whole };
  const [from = whole.from, to = whole.to] = isDate(choice.from) && isDate(choice.to) ? [choice.from, choice.to].toSorted() : [];
  return { kind, from: spanDays({ from, to }) > MAX_DAYS ? shiftDate(to, 1 - MAX_DAYS) : from, to };
}

/**
 * Bulan yang saldo awalnya dipakai. Periode boleh mulai sebelum pencatatan saldo, asal belum ada kas sebelum itu.
 * null kalau saldo di awal periode memang tidak bisa diketahui.
 */
export function balanceMonth(span: DateSpan, recordedFrom: string | null, cash: CashTransaction[]): string | null {
  if (recordedFrom === null || recordedFrom > monthOf(span.to)) return null;
  if (recordedFrom <= monthOf(span.from)) return monthOf(span.from);
  return cash.some((t) => isWithin(span, t.date) && monthOf(t.date) < recordedFrom) ? null : recordedFrom;
}

/** Masa sebelumnya yang sepadan. Bulan berjalan dibandingkan dengan tanggal yang sama di bulan lalu. */
export function previousSpan(period: Period, today: string): DateSpan {
  if (period.kind === "month") return comparableRange(monthOf(period.from), today, today);
  return { from: shiftDate(period.from, -spanDays(period)), to: shiftDate(period.from, -1) };
}

/** Tanggal untuk tombol maju dan mundur. */
export const movePeriod = ({ kind, from, to }: Period, by: 1 | -1): string =>
  kind === "month" ? shiftMonth(monthOf(from), by) : shiftDate(to, by * (kind === "week" ? 7 : 1));

export function monthsIn({ from, to }: DateSpan): string[] {
  const months: string[] = [];
  for (let month = monthOf(from); month <= monthOf(to); month = shiftMonth(month, 1)) months.push(month);
  return months;
}

export const isWithin = ({ from, to }: DateSpan, date: string): boolean => date >= from && date <= to;

export type BucketSize = "day" | "week" | "month";
const DAILY_LIMIT = 45;
const WEEKLY_LIMIT = 184;

/** Rentang panjang dikelompokkan, supaya batang grafiknya tetap terbaca. */
export const bucketSize = (span: DateSpan): BucketSize => (spanDays(span) <= DAILY_LIMIT ? "day" : spanDays(span) <= WEEKLY_LIMIT ? "week" : "month");

/** Potongan yang bersambung dari tanggal pertama sampai terakhir, tanpa ada yang terlewat. */
export function splitSpan(span: DateSpan): DateSpan[] {
  const size = bucketSize(span);
  if (size === "day") return dateRange(span.from, span.to).map((date) => ({ from: date, to: date }));
  const spans: DateSpan[] = [];
  for (let from = span.from; from <= span.to; ) {
    const end = size === "week" ? shiftDate(from, 6) : wholeMonth(monthOf(from)).to;
    const to = end < span.to ? end : span.to;
    spans.push({ from, to });
    from = shiftDate(to, 1);
  }
  return spans;
}

export interface FlowBucket extends DateSpan {
  income: number;
  expense: number;
  /** Saldo di akhir potongan ini. null kalau saldo awal belum diisi. */
  balance: number | null;
  cash: CashTransaction[];
}

/** Uang masuk, uang keluar, dan saldo di tiap potongan waktu. */
export function flowBuckets(spans: DateSpan[], cash: CashTransaction[], opening: number | null): FlowBucket[] {
  let balance = opening;
  return spans.map((span) => {
    const own = cash.filter((t) => isWithin(span, t.date));
    if (balance !== null) balance += netCash(own);
    return { ...span, income: sumCash(own, "income"), expense: sumCash(own, "expense"), balance, cash: own };
  });
}
