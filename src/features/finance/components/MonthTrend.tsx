import Link from "next/link";
import { Card } from "@/components/Card";
import { NUMBER_CELL } from "@/components/styles";
import { TrendChart } from "@/components/TrendChart";
import { formatMonth, formatPercent, formatRupiah } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";
import type { HistoryData } from "../lib/load-history";

/** Hasil beberapa bulan terakhir, terbaru di atas. */
export function MonthTrend({ results }: { results: HistoryData["results"] }) {
  return (
    <Card title="Bulan ke bulan" subtitle="Paling lama enam bulan. Bulan sebelum ada catatan kas tidak ditampilkan.">
      {results.length > 1 && (
        <TrendChart
          dates={results.map((r) => r.month)}
          labels={results.map((r) => formatMonth(r.month))}
          unit="rupiah"
          series={[
            { name: "Pendapatan", color: "var(--color-series-1)", values: results.map((r) => r.income) },
            { name: "Biaya", color: "var(--color-series-2)", values: results.map((r) => r.expense) },
          ]}
        />
      )}
      <div className="overflow-x-auto">
        <table className="w-full tabular-nums">
          <thead className="border-b border-line text-xs text-muted">
            <tr>
              <th className="px-1 py-2 text-left sm:px-2">Bulan</th>
              <th className={`${NUMBER_CELL} max-sm:hidden`}>Pendapatan</th>
              <th className={`${NUMBER_CELL} max-sm:hidden`}>Biaya</th>
              <th className={NUMBER_CELL}>Laba</th>
              <th className={`${NUMBER_CELL} max-sm:hidden`}>Margin</th>
              <th className={NUMBER_CELL}>Saldo akhir</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {results.toReversed().map((r) => (
              <tr key={r.month}>
                <td className="px-1 py-2 whitespace-nowrap sm:px-2">
                  <Link href={hrefWith(ROUTES.financeProfit, { month: r.month })} className="font-semibold hover:text-accent">
                    {formatMonth(r.month)}
                  </Link>
                </td>
                <td className={`${NUMBER_CELL} max-sm:hidden`}>{formatRupiah(r.income)}</td>
                <td className={`${NUMBER_CELL} max-sm:hidden`}>{formatRupiah(r.expense)}</td>
                <td className={`${NUMBER_CELL} font-semibold ${r.profit < 0 ? "text-danger" : ""}`}>{formatRupiah(r.profit)}</td>
                <td className={`${NUMBER_CELL} max-sm:hidden`}>{r.margin === null ? "-" : formatPercent(r.margin)}</td>
                <td className={NUMBER_CELL}>{r.balance === null ? "-" : formatRupiah(r.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
