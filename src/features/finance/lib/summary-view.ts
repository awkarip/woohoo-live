import { incomeSourceNames, rankCash, rankIncome, type RankedCash } from "@/domain/cash-insight";
import { operatingCash } from "@/domain/cash-report";
import type { DateSpan } from "@/domain/period";
import type { CashTransaction, CashType } from "@/domain/types";
import { PAYOUT_LABELS } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith, readOption, type RawParams } from "@/lib/search-params";
import type { SummaryData } from "./load-summary";
import { periodLinks, periodParams } from "@/lib/period-links";

export const SUMMARY_CHARTS = ["flow", "balance", "table"] as const;
export type SummaryChart = (typeof SUMMARY_CHARTS)[number];

export const reportPath = (type: CashType) => (type === "income" ? ROUTES.financeIncome : ROUTES.financeExpense);

export type SummaryView = ReturnType<typeof buildSummaryView>;

/** Yang dipilih di Ringkasan, dan alamat laporan di balik tiap angkanya. */
export function buildSummaryView(params: RawParams, data: SummaryData) {
  const { period, cash, previousCash, categories, today } = data;
  const sources = incomeSourceNames(categories, PAYOUT_LABELS);
  const chart = readOption(params, "chart", SUMMARY_CHARTS, "flow");
  const keep: Record<string, string> = chart === "flow" ? {} : { chart };
  const reportHref = (type: CashType, more: Record<string, string> = {}) => hrefWith(reportPath(type), { ...periodParams(period), ...more });
  const linked = (type: CashType, rows: RankedCash[]) => rows.map((row) => ({ ...row, href: reportHref(type, { key: row.key }) }));
  const business = (list: CashTransaction[], type: CashType) => operatingCash(list, categories, type);

  return {
    chart,
    reportHref,
    income: linked("income", rankIncome(business(cash, "income"), business(previousCash, "income"), sources)),
    expense: linked("expense", rankCash(business(cash, "expense"), business(previousCash, "expense"), categories, "expense", Infinity)),
    /** Rincian singkat satu potongan waktu, untuk grafik. */
    describe: (list: CashTransaction[]) => ({ income: rankIncome(list, [], sources), expense: rankCash(list, [], categories, "expense", Infinity) }),
    chartHref: (next: SummaryChart) => hrefWith(ROUTES.finance, { ...periodParams(period), ...(next === "flow" ? {} : { chart: next }) }),
    ...periodLinks(ROUTES.finance, period, today, keep),
    /** Membuka satu hari, atau rentang kalau potongannya lebih panjang. */
    spanHref: ({ from, to }: DateSpan) => hrefWith(ROUTES.finance, { ...periodParams({ kind: from === to ? "day" : "custom", from, to }), ...keep }),
  };
}
