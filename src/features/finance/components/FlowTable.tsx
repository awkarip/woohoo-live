import Link from "next/link";
import { NUMBER_CELL } from "@/components/styles";
import type { DateSpan, FlowBucket } from "@/domain/period";
import { formatRupiah } from "@/lib/format";

interface FlowTableProps {
  buckets: FlowBucket[];
  nameOf: (span: DateSpan) => string;
  hrefOf: (span: DateSpan) => string;
}

/** Angka di balik grafik, terbaru di atas. */
export function FlowTable({ buckets, nameOf, hrefOf }: FlowTableProps) {
  return (
    <div className="max-h-96 overflow-auto">
      <table className="w-full tabular-nums">
        <thead className="sticky top-0 border-b border-line bg-card text-xs text-muted">
          <tr>
            <th className="px-1 py-2 text-left sm:px-2">Waktu</th>
            <th className={NUMBER_CELL}>Masuk</th>
            <th className={NUMBER_CELL}>Keluar</th>
            <th className={`${NUMBER_CELL} max-sm:hidden`}>Selisih</th>
            <th className={`${NUMBER_CELL} max-sm:hidden`}>Saldo akhir</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {buckets.toReversed().map((b) => (
            <tr key={b.from}>
              <td className="px-1 py-2 whitespace-nowrap sm:px-2">
                <Link href={hrefOf(b)} scroll={false} className="font-semibold hover:text-accent">
                  {nameOf(b)}
                </Link>
              </td>
              <td className={NUMBER_CELL}>{b.income === 0 ? "-" : formatRupiah(b.income)}</td>
              <td className={NUMBER_CELL}>{b.expense === 0 ? "-" : formatRupiah(b.expense)}</td>
              <td className={`${NUMBER_CELL} max-sm:hidden ${b.income < b.expense ? "text-danger" : ""}`}>{formatRupiah(b.income - b.expense)}</td>
              <td className={`${NUMBER_CELL} max-sm:hidden`}>{b.balance === null ? "-" : formatRupiah(b.balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
