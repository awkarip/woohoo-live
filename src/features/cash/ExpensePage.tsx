import { PageBody } from "@/components/PageHeader";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import { EXPENSE_GROUPS, rankPayees } from "@/domain/expense";
import { sumCash } from "@/domain/finance";
import { formatPeriod } from "@/lib/compare";
import type { RawParams } from "@/lib/search-params";
import { CashChart } from "./components/CashChart";
import { CashList } from "./components/CashList";
import { CashHeader, CashInputArea } from "./components/CashTop";
import { ExpenseSummary } from "./components/ExpenseSummary";
import { RankCard } from "./components/RankCard";
import { buildCashView, GROUP_LABELS } from "./lib/cash-view";
import { loadCash, loadEarlier } from "./lib/load-cash";

const PAYEES_SHOWN = 8;

/** Kas > Uang keluar. */
export async function ExpensePage({ params }: { params: RawParams }) {
  const data = await loadCash(params);
  const { viewer, month, today, range, cash, previous, recent, categories, showTotals } = data;
  const view = buildCashView({ ...data, params, type: "expense" });
  const showChart = showTotals && view.ofType.length > 0;
  const earlier = showChart && view.chart === "months" ? await loadEarlier(viewer, month) : [];
  const total = showTotals ? sumCash(view.ofType, "expense") : undefined;
  const payees = rankPayees(view.ofType, view.previousInGroup, PAYEES_SHOWN).map((row) => ({ ...row, isActive: row.key !== "" && row.key === view.query.toLowerCase(), href: row.key ? view.searchHref(row.name) : undefined }));
  const groups = [{ value: "", label: "Semua", href: view.groupHref("") }, ...EXPENSE_GROUPS.map((group) => ({ value: group, label: GROUP_LABELS[group], href: view.groupHref(group) }))];

  return (
    <>
      <CashHeader page="expense" month={month} />
      <PageBody>
        <CashInputArea type="expense" data={data} />
        {showTotals && <ExpenseSummary cash={cash} previous={previous} categories={categories} period={formatPeriod(range)} />}
        {showTotals && <SegmentedLinks label="Kelompok pengeluaran" items={groups} active={view.group} />}
        {showChart && <CashChart kind={view.chart} type="expense" month={month} today={today} view={view} history={[...earlier, ...recent]} />}
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_340px]">
          <CashList params={params} view={view} data={data} />
          <div className="space-y-5">
            <RankCard title="Untuk apa" rows={view.ranking} range={range} total={total} />
            <RankCard title="Ke siapa" rows={payees} range={range} total={total} />
          </div>
        </div>
      </PageBody>
    </>
  );
}
