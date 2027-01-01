import { Card } from "@/components/Card";
import { DayChart } from "@/components/DayChart";
import { FlowChart } from "@/components/FlowChart";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import type { RankedCash } from "@/domain/cash-insight";
import { bucketSize, flowBuckets, spanDays, splitSpan, type DateSpan } from "@/domain/period";
import { sumCash } from "@/domain/finance";
import { totalBalance } from "@/domain/wallet";
import { formatRupiah } from "@/lib/format";
import { BUCKET_NAMES, bucketAxis, bucketTitle } from "@/lib/period-links";
import type { SummaryData } from "../lib/load-summary";
import { SUMMARY_CHARTS, type SummaryChart, type SummaryView } from "../lib/summary-view";
import { FlowTable } from "./FlowTable";

const LABELS: Record<SummaryChart, string> = { flow: "Masuk & keluar", balance: "Saldo", table: "Tabel" };
const TOP_LINES = 3;

const topLines = (rows: RankedCash[]) => rows.slice(0, TOP_LINES).map((row) => `· ${row.name}: ${formatRupiah(row.current)}`);

/** Uang masuk lawan uang keluar sepanjang periode. Tiap batang bisa dibuka. */
export function SummaryChartCard({ data, view }: { data: SummaryData; view: SummaryView }) {
  const { period, cash, start, today } = data;
  const size = bucketSize(period);
  const all = flowBuckets(splitSpan(period), cash, start.size === 0 ? null : totalBalance(start));
  // Hari yang belum lewat tidak punya saldo, kecuali kasnya sudah dicatat.
  const lastUsed = all.findLastIndex((b) => b.from <= today || b.cash.length > 0);
  const buckets = all.slice(0, lastUsed + 1);
  const nameOf = (span: DateSpan) => bucketTitle(size, span);
  const shortName = (span: DateSpan, i: number) => bucketAxis(size, span, i);
  const days = spanDays({ from: period.from, to: period.to < today ? period.to : today });
  const average = (type: "income" | "expense") => formatRupiah(days > 0 ? sumCash(cash, type) / days : 0);

  const content = {
    flow: () => (
      <FlowChart
        label={`Uang masuk dan uang keluar per ${BUCKET_NAMES[size]}`}
        points={all.map((b, i) => {
          const { income, expense } = view.describe(b.cash);
          return {
            key: b.from,
            label: shortName(b, i),
            title: nameOf(b),
            income: b.income,
            expense: b.expense,
            lines: [`Masuk: ${formatRupiah(b.income)}`, ...topLines(income), `Keluar: ${formatRupiah(b.expense)}`, ...topLines(expense), `Selisih: ${formatRupiah(b.income - b.expense)}`],
            href: b.cash.length > 0 ? view.spanHref(b) : undefined,
          };
        })}
      />
    ),
    balance: () =>
      start.size === 0 ? (
        <p className="py-8 text-center text-muted">Saldo awal belum diisi.</p>
      ) : (
        <DayChart
          kind="area"
          unit="rupiah"
          label={`Saldo semua rekening per ${BUCKET_NAMES[size]}`}
          dates={all.map((b) => b.from)}
          labels={size === "day" ? undefined : all.map((b, i) => shortName(b, i))}
          points={buckets.map((b) => ({ value: b.balance ?? 0, lines: [`Saldo akhir: ${formatRupiah(b.balance ?? 0)}`, `Masuk: ${formatRupiah(b.income)}`, `Keluar: ${formatRupiah(b.expense)}`] }))}
        />
      ),
    table: () => <FlowTable buckets={buckets.filter((b) => b.cash.length > 0)} nameOf={nameOf} hrefOf={view.spanHref} />,
  };

  return (
    <Card
      title={`${view.chart === "balance" ? "Saldo" : "Uang masuk dan keluar"} per ${BUCKET_NAMES[size]}`}
      subtitle={`Rata-rata masuk ${average("income")} dan keluar ${average("expense")} per hari. ${view.chart === "flow" ? "Klik batangnya untuk membuka rinciannya." : ""}`}
      action={<SegmentedLinks label="Bentuk grafik" active={view.chart} items={SUMMARY_CHARTS.map((value) => ({ value, label: LABELS[value], href: view.chartHref(value) }))} />}
    >
      {cash.length === 0 ? <p className="py-8 text-center text-muted">Belum ada transaksi kas di periode ini.</p> : content[view.chart]()}
    </Card>
  );
}
