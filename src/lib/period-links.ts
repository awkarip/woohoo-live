import { monthOf } from "@/domain/calendar";
import { movePeriod, PERIODS, resolvePeriod, type BucketSize, type DateSpan, type Period, type PeriodKind } from "@/domain/period";
import { formatPeriod } from "./compare";
import { formatDate, formatDay, formatMonth } from "./format";
import { hrefWith, readOption, type RawParams } from "./search-params";

export const textParam = (params: RawParams, key: string) => (typeof params[key] === "string" ? params[key] : "");

export const readPeriod = (params: RawParams, latestMonth: string, today: string): Period =>
  resolvePeriod({ kind: readOption(params, "range", PERIODS, "month"), month: textParam(params, "month"), date: textParam(params, "date"), from: textParam(params, "from"), to: textParam(params, "to") }, latestMonth, today);

/** Isi alamat untuk satu periode. */
export const periodParams = ({ kind, from, to }: Period): Record<string, string> =>
  kind === "month" ? { month: monthOf(from) } : kind === "custom" ? { range: kind, from, to } : { range: kind, date: to };

export const periodLabel = ({ kind, from, to }: Period): string =>
  kind === "month" ? formatMonth(monthOf(from)) : from === to ? formatDate(from) : from.slice(0, 4) === to.slice(0, 4) ? `${formatPeriod({ from, to })} ${to.slice(0, 4)}` : `${formatDate(from)}-${formatDate(to)}`;

export type PeriodLinks = ReturnType<typeof periodLinks>;

/** Alamat untuk ganti dan geser periode di satu halaman. `keep` adalah pilihan lain yang ikut terbawa. */
export function periodLinks(path: string, period: Period, today: string, keep: Record<string, string>) {
  const month = monthOf(period.to);
  const chosen = (kind: PeriodKind): Period =>
    resolvePeriod({ kind, month, date: period.kind === "month" ? "" : period.to, ...(period.kind === "day" ? { from: "", to: "" } : { from: period.from, to: period.to }) }, month, today);
  return {
    kindHref: (kind: PeriodKind) => hrefWith(path, { ...periodParams(chosen(kind)), ...keep }),
    moveHref: (by: 1 | -1) => {
      const next = movePeriod(period, by);
      return hrefWith(path, { ...(period.kind === "month" ? { month: next } : { range: period.kind, date: next }), ...keep });
    },
  };
}

export const BUCKET_NAMES: Record<BucketSize, string> = { day: "hari", week: "minggu", month: "bulan" };

/** Nama satu potongan grafik, lengkap. */
export const bucketTitle = (size: BucketSize, span: DateSpan): string => (size === "month" ? formatMonth(monthOf(span.from)) : formatPeriod(span));

/** Nama potongan di sumbu. Yang harian cukup angkanya, kecuali yang pertama dan tanggal 1. */
export const bucketAxis = (size: BucketSize, span: DateSpan, i: number): string =>
  size === "month" ? formatMonth(monthOf(span.from)) : i === 0 || span.from.endsWith("-01") || size === "week" ? formatDay(span.from) : String(Number(span.from.slice(8)));
