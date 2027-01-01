import Link from "next/link";
import { SortHeader } from "@/components/SortHeader";
import { averageOf, type ReportSort, type ReportTotals } from "@/domain/cash-report";
import { shortChange } from "@/lib/compare";
import { formatNumber, formatPercent, formatRupiah } from "@/lib/format";
import type { BreakdownView, ReportGroup } from "../lib/breakdown-view";

const CELL = "px-2 py-2 text-right whitespace-nowrap";
export const GROUP_LABELS: Record<ReportGroup, string> = { source: "Sumber", account: "Akun TikTok", category: "Kategori", group: "Kelompok", payee: "Penerima", wallet: "Rekening" };

/** Satu baris per kelompok. Klik namanya untuk membuka transaksinya. */
export function BreakdownTable({ view }: { view: BreakdownView }) {
  const { type, rows, totals, sort, direction } = view;
  const isCompared = totals.previous !== 0;
  const hasDeduction = totals.gross !== totals.total;
  const header = (key: ReportSort, label: string) => (
    <SortHeader label={label} numeric={key !== "name"} direction={sort === key ? direction : null} href={view.sortHref(key, sort === key ? (direction === "desc" ? "asc" : "desc") : key === "name" ? "asc" : "desc")} />
  );
  const cells = (row: ReportTotals) => (
    <>
      <td className={`${CELL} font-semibold`}>{formatRupiah(row.total)}</td>
      <td className={CELL}>{totals.total === 0 ? "-" : formatPercent((row.total / totals.total) * 100)}</td>
      <td className={CELL}>{formatNumber(row.count)}</td>
      <td className={CELL}>{formatRupiah(averageOf(row))}</td>
      <td className={CELL}>{formatRupiah(row.largest)}</td>
      {type === "expense" && <td className={CELL}>{row.noReceipt === 0 ? "-" : formatNumber(row.noReceipt)}</td>}
      {hasDeduction && <td className={CELL}>{formatRupiah(row.gross)}</td>}
      {hasDeduction && <td className={CELL}>{row.gross === row.total ? "-" : formatRupiah(row.total - row.gross)}</td>}
      {isCompared && <td className={`${CELL} text-muted`}>{formatRupiah(row.previous)}</td>}
      {isCompared && <td className={`${CELL} text-muted`}>{row.previous === 0 ? "-" : shortChange(row.total, row.previous)}</td>}
    </>
  );
  return (
    <div className="overflow-x-auto">
      <table className="w-full tabular-nums">
        <thead className="border-b border-line text-xs text-muted">
          <tr>
            {header("name", GROUP_LABELS[view.by])}
            {header("total", type === "income" ? "Diterima" : "Total")}
            <th className={CELL}>Porsi</th>
            {header("count", "Transaksi")}
            {header("average", "Rata-rata")}
            {header("largest", "Terbesar")}
            {type === "expense" && <th className={CELL}>Tanpa bukti</th>}
            {hasDeduction && <th className={CELL}>Sebelum potongan</th>}
            {hasDeduction && <th className={CELL}>Potongan</th>}
            {isCompared && <th className={CELL}>Sebelumnya</th>}
            {isCompared && <th className={CELL}>Perubahan</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.key} className={row.key === view.key ? "bg-accent-soft" : "hover:bg-page"}>
              <td className="px-2 py-2">
                <Link href={view.rowHref(row.key)} scroll={false} aria-current={row.key === view.key ? "true" : undefined} className="font-medium whitespace-nowrap hover:text-accent">
                  {row.name}
                </Link>
              </td>
              {cells(row)}
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t border-muted font-bold">
          <tr>
            <td className="px-2 py-2">Total</td>
            {cells(totals)}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
