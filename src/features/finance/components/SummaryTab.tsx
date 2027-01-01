import { Card } from "@/components/Card";
import { RankBars, type RankRow } from "@/components/RankBars";
import type { Investor } from "@/domain/investor";
import { formatPeriod } from "@/lib/compare";
import type { HistoryData } from "../lib/load-history";
import type { DebtData, PayoutData } from "../lib/load-obligations";
import type { SummaryData } from "../lib/load-summary";
import { periodLabel } from "@/lib/period-links";
import type { SummaryView } from "../lib/summary-view";
import { BalanceBridge } from "./BalanceBridge";
import { CashIssues } from "./CashIssues";
import { MonthTrend } from "./MonthTrend";
import { OpenItems } from "./OpenItems";
import { StatementKpis } from "./StatementKpis";
import { StatementTable } from "./StatementTable";
import { SummaryChartCard } from "./SummaryChartCard";
import { WalletBalances } from "./WalletBalances";

interface SummaryTabProps {
  data: SummaryData;
  view: SummaryView;
  /** Hanya di tampilan bulanan. */
  history: HistoryData | null;
  debts: DebtData;
  payout: PayoutData;
  investors: Investor[];
}

export function SummaryTab({ data, view, history, debts, payout, investors }: SummaryTabProps) {
  const { period, comparison, month, report, statement } = data;
  return (
    <>
      <StatementKpis data={data} withBalance />
      {/* Kas dibuka per bulan, jadi jumlahnya hanya cocok di tampilan bulanan. */}
      {period.kind === "month" && <CashIssues data={data} />}
      {/* Satu hari hanya punya satu batang, jadi langsung ke laporannya. */}
      {period.from !== period.to && <SummaryChartCard data={data} view={view} />}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          <Card title="Hasil usaha" subtitle="Dari pendapatan turun ke laba. Rinciannya di Laba rugi.">
            <StatementTable statement={statement} periods={{ current: periodLabel(period), previous: formatPeriod(comparison) }} />
          </Card>
          <WalletBalances data={data} />
        </div>
        <div className="min-w-0 space-y-5">
          <BalanceBridge data={data} />
          <OpenItems month={month} debts={debts} payout={payout} investors={investors} />
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Ranking title="Sumber pendapatan" rows={view.income} total={report.income.current} />
        <Ranking title="Biaya terbesar" rows={view.expense} total={report.expense.current} />
      </div>
      {history && history.results.length > 1 && <MonthTrend results={history.results} />}
    </>
  );
}

function Ranking({ title, rows, total }: { title: string; rows: RankRow[]; total: number }) {
  return (
    <Card title={title} subtitle="Klik untuk membuka laporannya.">
      {rows.length === 0 ? <p className="py-4 text-center text-muted">Belum ada.</p> : <div className="max-h-96 overflow-x-hidden overflow-y-auto px-2"><RankBars rows={rows} total={total} /></div>}
    </Card>
  );
}
