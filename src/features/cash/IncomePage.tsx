import { Suspense } from "react";
import { PageBody } from "@/components/PageHeader";
import { sumCash } from "@/domain/finance";
import { formatPeriod } from "@/lib/compare";
import type { RawParams } from "@/lib/search-params";
import { CashChart } from "./components/CashChart";
import { CashList } from "./components/CashList";
import { CashSummary } from "./components/CashSummary";
import { CashHeader, CashInputArea } from "./components/CashTop";
import { IncomeAccounts } from "./components/IncomeAccounts";
import { PendingWithdrawals } from "./components/PendingWithdrawals";
import { RankCard } from "./components/RankCard";
import { buildCashView } from "./lib/cash-view";
import { loadCash, loadEarlier } from "./lib/load-cash";

/** Kas > Uang masuk. */
export async function IncomePage({ params }: { params: RawParams }) {
  const data = await loadCash(params);
  const { viewer, month, today, range, cash, previous, recent, accounts, showTotals } = data;
  const view = buildCashView({ ...data, params, type: "income" });
  const showChart = showTotals && view.ofType.length > 0;
  const earlier = showChart && view.chart === "months" ? await loadEarlier(viewer, month) : [];

  return (
    <>
      <CashHeader page="income" month={month} showImport={showTotals} />
      <PageBody>
        <CashInputArea type="income" data={data} />
        {showTotals && cash.length > 0 && <CashSummary type="income" cash={cash} previous={previous} period={formatPeriod(range)} />}
        {showChart && <CashChart kind={view.chart} type="income" month={month} today={today} view={view} history={[...earlier, ...recent]} />}
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_340px]">
          <CashList params={params} view={view} data={data} />
          <div className="space-y-5">
            <RankCard title="Uang masuk dari mana" rows={view.ranking} range={range} total={showTotals ? sumCash(view.ofType, "income") : undefined} />
            {showTotals && (
              <Suspense>
                <PendingWithdrawals viewer={viewer} month={month} accounts={accounts} />
              </Suspense>
            )}
            <IncomeAccounts cash={view.ofType} accounts={accounts} activeAccount={view.account?.id} hrefFor={view.accountHref} />
          </div>
        </div>
      </PageBody>
    </>
  );
}
