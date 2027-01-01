import { Card } from "@/components/Card";
import { RankBars } from "@/components/RankBars";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import { todayInJakarta } from "@/domain/calendar";
import { formatPeriod } from "@/lib/compare";
import { formatRupiah } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith, readOption, type RawParams } from "@/lib/search-params";
import { FinanceFrame } from "./components/FinanceFrame";
import { PeriodControls } from "@/components/PeriodControls";
import { ProfitMatrix } from "./components/ProfitMatrix";
import { StatementKpis } from "./components/StatementKpis";
import { StatementTable } from "./components/StatementTable";
import { loadHistory } from "./lib/load-history";
import { openFinance } from "./lib/load-page";
import { loadSummary } from "./lib/load-summary";
import { periodLabel, periodLinks, periodParams, readPeriod } from "@/lib/period-links";
import { reportPath } from "./lib/summary-view";

const TOP_COSTS = 8;

/** Keuangan > Laba rugi. */
export async function ProfitLossPage({ params }: { params: RawParams }) {
  const { viewer, latestMonth } = await openFinance();
  const today = todayInJakarta();
  const isMonths = readOption(params, "view", ["compare", "months"], "compare") === "months";
  // Tampilan enam bulan selalu berakhir di satu bulan utuh.
  const data = await loadSummary(viewer, readPeriod(isMonths ? { ...params, range: "month" } : params, latestMonth, today), today);
  const { period, comparison, statement, report, estimatedRevenue, categories, month } = data;
  const views = [
    { value: "compare", label: "Satu periode", href: hrefWith(ROUTES.financeProfit, periodParams(period)) },
    { value: "months", label: "6 bulan", href: hrefWith(ROUTES.financeProfit, { month, view: "months" }) },
  ];
  const switcher = <SegmentedLinks label="Tampilan" items={views} active={isMonths ? "months" : "compare"} />;
  if (isMonths) {
    return (
      <FinanceFrame page="profit" data={data}>
        <Card title="Laba rugi 6 bulan" subtitle="Dihitung dari uang yang benar-benar masuk dan keluar." action={switcher}>
          <ProfitMatrix months={(await loadHistory(viewer, data)).months} categories={categories} />
        </Card>
      </FinanceFrame>
    );
  }
  const costs = [...statement.salary, ...statement.office.flatMap((g) => g.lines)].filter((l) => l.current > 0).toSorted((a, b) => b.current - a.current);
  const hrefOf = (type: "income" | "expense", key: string) => hrefWith(reportPath(type), { ...periodParams(period), ...(type === "income" ? { by: "category" } : {}), key });
  return (
    <FinanceFrame page="profit" data={data} controls={<PeriodControls period={period} links={periodLinks(ROUTES.financeProfit, period, today, {})} />}>
      <StatementKpis data={data} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card title="Laporan laba rugi" subtitle="Dari uang yang benar-benar masuk dan keluar. Klik kategori untuk rinciannya." action={switcher}>
          <StatementTable statement={statement} periods={{ current: periodLabel(period), previous: formatPeriod(comparison) }} hrefOf={hrefOf} />
        </Card>
        <div className="space-y-5">
          <Card title="Biaya terbesar" subtitle="Porsi dari semua biaya.">
            {costs.length === 0 ? <p className="py-4 text-center text-muted">Belum ada biaya.</p> : <div className="px-2"><RankBars rows={costs.slice(0, TOP_COSTS).map((l) => ({ ...l, href: hrefOf("expense", l.key.replace(/^expense-/, "")) }))} total={report.expense.current} /></div>}
          </Card>
          <Card title="Di luar laba rugi" subtitle="Mengubah saldo, tapi bukan hasil atau biaya usaha.">
            {report.excluded.length === 0 && <p className="py-4 text-center text-muted">Tidak ada.</p>}
            <ul className="divide-y divide-line">
              {report.excluded.map((line) => (
                <li key={line.key} className="flex justify-between gap-3 py-2 tabular-nums">
                  <span className="min-w-0">{line.name}</span>
                  <b className="whitespace-nowrap">{formatRupiah(line.current)}</b>
                </li>
              ))}
            </ul>
          </Card>
          {estimatedRevenue !== null && <p className="text-[13px] text-muted">Perkiraan omzet dari koin {formatRupiah(estimatedRevenue)} (USD dikali kurs). Hanya pembanding, tidak ikut dihitung di laba.</p>}
        </div>
      </div>
    </FinanceFrame>
  );
}
