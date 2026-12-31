import { cashValue } from "@/domain/finance";
import type { CashCategory, CashTransaction } from "@/domain/types";
import { formatDay, formatRupiah } from "@/lib/format";
import { CashDialog } from "./CashDialog";

interface CashTableProps {
  transactions: CashTransaction[];
  categories: CashCategory[];
}

export function CashTable({ transactions, categories }: CashTableProps) {
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const nameOf = (t: CashTransaction) => names.get(t.categoryId) ?? "Tidak dikenal";

  return (
    <div className="overflow-x-auto">
      <table className="w-full tabular-nums">
        <thead className="border-b border-line text-left text-xs text-muted">
          <tr>
            <th className="px-1 py-2 sm:px-2">Tanggal</th>
            <th className="px-1 py-2 sm:px-2">Keterangan</th>
            <th className="px-1 py-2 sm:px-2 max-sm:hidden">Kategori</th>
            <th className="px-1 py-2 sm:px-2 text-right">Jumlah</th>
            <th className="px-1 py-2 sm:px-2">
              <span className="sr-only">Ubah</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {transactions.map((t) => (
            <tr key={t.id}>
              <td className="px-1 py-2 sm:px-2 whitespace-nowrap">{formatDay(t.date)}</td>
              <td className="px-1 py-2 sm:px-2">
                {t.description}
                <span className="block text-xs text-muted sm:hidden">{nameOf(t)}</span>
              </td>
              <td className="px-1 py-2 sm:px-2 max-sm:hidden">{nameOf(t)}</td>
              <td className={`px-1 py-2 sm:px-2 text-right whitespace-nowrap ${t.type === "income" ? "text-good" : ""}`}>
                {t.type === "income" ? "+" : "-"}
                {formatRupiah(cashValue(t))}
              </td>
              <td className="px-1 py-2 sm:px-2 text-right">
                <CashDialog categories={categories} transaction={t} defaultDate={t.date} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
