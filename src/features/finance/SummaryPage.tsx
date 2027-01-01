import { redirect } from "next/navigation";
import { listInvestors } from "@/data/queries";
import { todayInJakarta } from "@/domain/calendar";
import { ROUTES } from "@/lib/routes";
import { hrefWith, type RawParams } from "@/lib/search-params";
import { FinanceFrame } from "./components/FinanceFrame";
import { PeriodControls } from "@/components/PeriodControls";
import { SummaryTab } from "./components/SummaryTab";
import { loadHistory } from "./lib/load-history";
import { loadDebts, loadPayouts } from "./lib/load-obligations";
import { openFinance } from "./lib/load-page";
import { loadSummary } from "./lib/load-summary";
import { readPeriod } from "@/lib/period-links";
import { buildSummaryView } from "./lib/summary-view";

const OLD_TABS = new Map<string, string>([
  ["ledger", ROUTES.financeLedger],
  ["profit", ROUTES.financeProfit],
  ["payout", ROUTES.financePayout],
  ["debts", ROUTES.financeDebts],
  ["investors", ROUTES.financeInvestors],
  ["closing", ROUTES.financeClosing],
]);

/** Keuangan > Ringkasan. */
export async function SummaryPage({ params }: { params: RawParams }) {
  // Alamat lama sebelum halamannya dipisah.
  const moved = typeof params.tab === "string" ? OLD_TABS.get(params.tab) : undefined;
  if (moved) redirect(hrefWith(moved, Object.fromEntries(["month", "wallet"].flatMap((key) => (typeof params[key] === "string" ? [[key, params[key]]] : [])))));
  const { viewer, latestMonth } = await openFinance();
  const today = todayInJakarta();
  const data = await loadSummary(viewer, readPeriod(params, latestMonth, today), today);
  const { period, month } = data;
  const view = buildSummaryView(params, data);
  const [history, debts, payout, investors] = await Promise.all([period.kind === "month" ? loadHistory(viewer, data) : null, loadDebts(viewer, month), loadPayouts(viewer, month), listInvestors(viewer)]);
  return (
    <FinanceFrame page="finance" data={data} controls={<PeriodControls period={period} links={view} />}>
      <SummaryTab {...{ data, view, history, debts, payout, investors }} />
    </FinanceFrame>
  );
}
