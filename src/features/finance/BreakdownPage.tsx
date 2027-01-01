import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { KpiGrid } from "@/components/KpiGrid";
import { RankBars } from "@/components/RankBars";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import { todayInJakarta } from "@/domain/calendar";
import { averageOf } from "@/domain/cash-report";
import type { CashType } from "@/domain/types";
import { describeChange, formatPeriod } from "@/lib/compare";
import { formatNumber, formatPercent, formatRupiah } from "@/lib/format";
import type { RawParams } from "@/lib/search-params";
import { BreakdownTable, GROUP_LABELS } from "./components/BreakdownTable";
import { FinanceFrame } from "./components/FinanceFrame";
import { PeriodControls } from "@/components/PeriodControls";
import { TransactionList } from "./components/TransactionList";
import { buildBreakdown } from "./lib/breakdown-view";
import { openFinance } from "./lib/load-page";
import { loadSummary } from "./lib/load-summary";
import { periodLabel, readPeriod } from "@/lib/period-links";

const CHART_ROWS = 6;
/** Dua baris sudah jelas dari tabelnya. */
const MIN_CHART_ROWS = 3;

/** Keuangan > Pendapatan, dan Keuangan > Biaya. */
export async function BreakdownPage({ type, params }: { type: CashType; params: RawParams }) {
  const { viewer, latestMonth } = await openFinance();
  const today = todayInJakarta();
  const data = await loadSummary(viewer, readPeriod(params, latestMonth, today), today);
  const view = buildBreakdown(type, params, data);
  const { totals, rows, outside } = view;
  const isIncome = type === "income";
  const largest = rows.toSorted((a, b) => b.total - a.total);
  const top = largest[0];
  const share = top && totals.total > 0 ? `${formatPercent((top.total / totals.total) * 100)} dari total` : "";
  return (
    <FinanceFrame page={type} data={data} controls={<PeriodControls period={data.period} links={view} />}>
      <KpiGrid
        cards={[
          { title: isIncome ? "Pendapatan diterima" : "Total biaya", value: formatRupiah(totals.total), note: describeChange(totals.total, totals.previous, formatPeriod(data.comparison)) },
          isIncome
            ? { title: "Potongan saat ditarik", value: formatRupiah(totals.gross - totals.total), note: `Sebelum potongan ${formatRupiah(totals.gross)}` }
            : { title: "Belum ada bukti", value: `${formatNumber(totals.noReceipt)} transaksi`, note: `Dari ${formatNumber(totals.count)} transaksi` },
          { title: "Rata-rata per transaksi", value: formatRupiah(averageOf(totals)), note: `${formatNumber(totals.count)} transaksi` },
          { title: `${GROUP_LABELS[view.by]} terbesar`, value: top && top.total > 0 ? top.name : "-", note: share },
        ]}
      />
      <div className="overflow-x-auto">
        <SegmentedLinks label="Jumlahkan menurut" active={view.by} items={view.options.map((value) => ({ value, label: GROUP_LABELS[value], href: view.byHref(value) }))} />
      </div>
      {rows.length === 0 ? (
        <EmptyState title={`Belum ada ${isIncome ? "pendapatan" : "biaya"} di periode ini.`} />
      ) : (
        <>
          <Card title={`${isIncome ? "Pendapatan" : "Biaya"} per ${GROUP_LABELS[view.by].toLowerCase().replace("tiktok", "TikTok")}`} subtitle={`${periodLabel(data.period)}${totals.previous === 0 ? "" : `, dibandingkan ${formatPeriod(data.comparison)}`}. Klik nama untuk membuka transaksinya.`}>
            <BreakdownTable view={view} />
          </Card>
          {view.key ? (
            <TransactionList params={params} data={data} view={view} />
          ) : rows.length >= MIN_CHART_ROWS && (
            <Card title="Yang paling besar" subtitle="Porsi dari totalnya.">
              <div className="px-2">
                <RankBars rows={largest.slice(0, CHART_ROWS).map((row) => ({ ...row, current: row.total, href: view.rowHref(row.key) }))} total={totals.total} />
              </div>
            </Card>
          )}
        </>
      )}
      {outside > 0 && (
        <p className="text-[13px] text-muted">
          Tidak termasuk {formatRupiah(outside)} {isIncome ? "uang masuk yang bukan pendapatan usaha, seperti modal dan pelunasan kasbon" : "uang keluar yang bukan biaya usaha, seperti pengambilan owner dan kasbon"}.
        </p>
      )}
    </FinanceFrame>
  );
}
