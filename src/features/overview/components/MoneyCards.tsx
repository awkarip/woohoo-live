import Link from "next/link";
import { Card } from "@/components/Card";
import { DayChart } from "@/components/DayChart";
import { hasPrevious, RankBars } from "@/components/RankBars";
import { rankCash } from "@/domain/cash-insight";
import { cashValue } from "@/domain/finance";
import type { Overview } from "@/domain/overview";
import { bucketSize } from "@/domain/period";
import type { CashCategory, CashTransaction } from "@/domain/types";
import { formatPeriod } from "@/lib/compare";
import { formatRupiah } from "@/lib/format";
import { BUCKET_NAMES, bucketAxis } from "@/lib/period-links";

const LIMIT = 5;
const CHART_HEIGHT = 280;
const largestExpense = (cash: CashTransaction[]) => cash.filter((t) => t.type === "expense").toSorted((a, b) => cashValue(b) - cashValue(a))[0];

/** Gerak saldo dan isi pengeluaran. Hanya untuk owner. */
export function MoneyCards({ overview, categories, expenseHref }: { overview: Overview; categories: CashCategory[]; expenseHref: string }) {
  const { balance, cash, chart, comparison, endBalance, expense, income, period, spans } = overview;
  const size = bucketSize(chart);
  const net = income - expense;
  const ranking = rankCash(cash, comparison.cash, categories, "expense", LIMIT);
  const points = (balance ?? []).map((p) => {
    const largest = largestExpense(p.cash);
    return {
      value: p.balance ?? 0,
      lines: [
        `Saldo ${formatRupiah(p.balance ?? 0)}`,
        ...(p.income > 0 ? [`Masuk ${formatRupiah(p.income)}`] : []),
        ...(p.expense > 0 ? [`Keluar ${formatRupiah(p.expense)}`] : []),
        ...(largest ? [`Terbesar: ${largest.description} ${formatRupiah(cashValue(largest))}`] : []),
      ],
    };
  });
  const empty = balance === null ? "Saldo awal belum diisi, jadi saldonya belum bisa dihitung." : points.length === 0 ? "Belum ada data di periode ini." : null;

  return (
    <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
      <Card
        title={endBalance === null ? "Saldo kas" : `Saldo kas ${formatRupiah(endBalance)}`}
        subtitle={`${net < 0 ? "Berkurang" : "Bertambah"} ${formatRupiah(Math.abs(net))} di ${formatPeriod(period)}${period.kind === "day" ? ". Grafiknya 7 hari terakhir." : ""}`}
      >
        {empty ? (
          <p className="py-8 text-center text-muted">{empty}</p>
        ) : (
          <DayChart
            kind="area"
            unit="rupiah"
            label={`Saldo kas per ${BUCKET_NAMES[size]}`}
            dates={spans.map((s) => s.from)}
            labels={size === "day" ? undefined : spans.map((s, i) => bucketAxis(size, s, i))}
            points={points}
            height={CHART_HEIGHT}
          />
        )}
      </Card>
      <Card
        title="Uang keluar ke mana"
        subtitle={hasPrevious(ranking) ? `Garis hitam: ${formatPeriod(comparison)}` : "Terbesar di atas"}
        action={
          <Link href={expenseHref} className="font-semibold text-accent">
            Lihat rincian
          </Link>
        }
      >
        {ranking.length === 0 ? <p className="py-8 text-center text-muted">Belum ada uang keluar.</p> : <RankBars rows={ranking} total={expense} />}
      </Card>
    </div>
  );
}
