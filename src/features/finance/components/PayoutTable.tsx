import { NUMBER_CELL } from "@/components/styles";
import type { PayoutRow } from "@/domain/payout";
import { formatMonth, formatRupiah, formatUsd } from "@/lib/format";

export function PayoutTable({ rows }: { rows: PayoutRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full tabular-nums">
        <thead className="border-b border-line text-xs text-muted">
          <tr>
            <th className="px-1 py-2 text-left sm:px-2">Bulan live</th>
            <th className={`${NUMBER_CELL} max-lg:hidden`}>USD live</th>
            <th className={NUMBER_CELL}>Perkiraan</th>
            <th className={`${NUMBER_CELL} max-lg:hidden`}>USD cair</th>
            <th className={NUMBER_CELL}>Ditarik</th>
            <th className={`${NUMBER_CELL} max-sm:hidden`}>Selisih</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.month}>
              <td className="px-1 py-2 whitespace-nowrap sm:px-2">{formatMonth(r.month)}</td>
              <td className={`${NUMBER_CELL} max-lg:hidden`}>{formatUsd(r.liveUsd)}</td>
              <td className={NUMBER_CELL}>{r.estimated === null ? "Kurs kosong" : formatRupiah(r.estimated)}</td>
              <td className={`${NUMBER_CELL} max-lg:hidden`}>{formatUsd(r.paidUsd)}</td>
              <td className={NUMBER_CELL}>{formatRupiah(r.paidGross)}</td>
              <td className={`${NUMBER_CELL} max-sm:hidden`}>{r.difference === null ? "-" : formatRupiah(r.difference)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
