import { CASH_SORTS, sortCash } from "@/domain/cash-chart";
import { incomeSource, incomeSourceNames } from "@/domain/cash-insight";
import { cashTotals, operatingCash, REPORT_SORTS, reportRows, sortReport, type ReportSort } from "@/domain/cash-report";
import { nameKey } from "@/domain/expense";
import { netCash } from "@/domain/finance";
import type { CashTransaction, CashType } from "@/domain/types";
import { PAYOUT_LABELS } from "@/lib/format";
import { hrefWith, readOption, type RawParams, type SortDirection } from "@/lib/search-params";
import type { SummaryData } from "./load-summary";
import { periodLinks, periodParams, textParam } from "@/lib/period-links";
import { reportPath } from "./summary-view";

export const REPORT_GROUPS = { income: ["source", "account", "category", "wallet"], expense: ["category", "group", "payee", "wallet"] } as const;
export type ReportGroup = (typeof REPORT_GROUPS)[CashType][number];

/** Pengganti nilai kosong, supaya tetap bisa dipilih lewat alamat. */
const EMPTY = "-";

function grouping(by: ReportGroup, data: SummaryData, all: CashTransaction[]): { keyOf: (t: CashTransaction) => string; nameOf: (key: string) => string } {
  const { categories, wallets, accounts } = data;
  const named = (pairs: Iterable<readonly [string, string]>, empty = "Tidak dikenal") => {
    const names = new Map(pairs);
    return (key: string) => (key === EMPTY ? empty : (names.get(key) ?? "Tidak dikenal"));
  };
  const groupNames = new Map(categories.map((c) => [c.id, c.groupName || "Lain-lain"]));
  switch (by) {
    case "source":
      return { keyOf: incomeSource, nameOf: named(incomeSourceNames(categories, PAYOUT_LABELS)) };
    case "account":
      return { keyOf: (t) => t.payoutAccountId ?? EMPTY, nameOf: named(accounts.map((a) => [a.id, `@${a.username}`]), "Tidak dari satu akun") };
    case "wallet":
      return { keyOf: (t) => t.walletId, nameOf: named(wallets.map((w) => [w.id, w.name])) };
    case "payee":
      return { keyOf: (t) => nameKey(t.payee) || EMPTY, nameOf: named(all.map((t) => [nameKey(t.payee), t.payee.trim()]), "Penerima belum diisi") };
    case "group":
      return { keyOf: (t) => groupNames.get(t.categoryId) ?? EMPTY, nameOf: (key) => key };
    case "category":
      return { keyOf: (t) => t.categoryId, nameOf: named(categories.map((c) => [c.id, c.name])) };
  }
}

export type BreakdownView = ReturnType<typeof buildBreakdown>;

/** Laporan pendapatan atau biaya di satu periode, dijumlahkan menurut pilihan pengguna. */
export function buildBreakdown(type: CashType, params: RawParams, data: SummaryData) {
  const { period, categories, today } = data;
  const path = reportPath(type);
  const cash = operatingCash(data.cash, categories, type);
  const previous = operatingCash(data.previousCash, categories, type);
  const options: readonly ReportGroup[] = REPORT_GROUPS[type];
  const by = readOption(params, "by", options, options[0] ?? "category");
  const sort = readOption(params, "sort", REPORT_SORTS, "total");
  const direction = readOption(params, "dir", ["asc", "desc"], sort === "name" ? "asc" : "desc");
  const order = readOption(params, "order", CASH_SORTS, "newest");

  const { keyOf, nameOf } = grouping(by, data, [...cash, ...previous]);
  const rows = sortReport(reportRows(cash, previous, keyOf, nameOf), sort, direction);
  const key = rows.some((row) => row.key === textParam(params, "key")) ? textParam(params, "key") : "";

  const grouped: Record<string, string> = by === options[0] ? {} : { by };
  const sorted: Record<string, string> = sort === "total" && direction === "desc" ? {} : { sort, dir: direction };
  const picked: Record<string, string> = { ...(key ? { key } : {}), ...(order === "newest" ? {} : { order }) };
  const href = (changes: Record<string, string>) => hrefWith(path, { ...periodParams(period), ...changes });

  return {
    type,
    by,
    options,
    sort,
    direction,
    order,
    rows,
    totals: cashTotals(cash, previous),
    /** Uang dengan jenis yang sama, tapi di luar laba rugi. */
    outside: Math.abs(netCash(data.cash.filter((t) => t.type === type))) - Math.abs(netCash(cash)),
    key,
    title: key ? nameOf(key) : type === "income" ? "Semua pendapatan" : "Semua biaya",
    listed: sortCash(key ? cash.filter((t) => keyOf(t) === key) : cash, order),
    byHref: (next: ReportGroup) => href(next === options[0] ? {} : { by: next }),
    sortHref: (next: ReportSort, dir: SortDirection) => href({ ...grouped, ...picked, sort: next, dir }),
    /** Diklik lagi untuk melepas pilihan. */
    rowHref: (next: string) => href({ ...grouped, ...sorted, ...(next === key ? {} : { key: next }) }),
    clearHref: href({ ...grouped, ...sorted }),
    pageHref: (page: number) => href({ ...grouped, ...sorted, ...picked, page: String(page) }),
    ...periodLinks(path, period, today, { ...grouped, ...sorted, ...picked }),
  };
}
