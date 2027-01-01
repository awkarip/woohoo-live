import Link from "next/link";
import type { CashCategory, Wallet } from "@/domain/types";
import type { LedgerRow } from "@/domain/wallet";
import { formatDay, formatRupiah } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";

interface LedgerTableProps {
  month: string;
  rows: LedgerRow[];
  categories: CashCategory[];
  wallets: Wallet[];
  showWallet: boolean;
}

const CELL = "px-1 py-2 sm:px-2";
const MONEY = `${CELL} text-right whitespace-nowrap`;

export function LedgerTable({ month, rows, categories, wallets, showWallet }: LedgerTableProps) {
  const categoryNames = new Map(categories.map((c) => [c.id, c.name]));
  const walletNames = new Map(wallets.map((w) => [w.id, w.name]));
  const categoryOf = (row: LedgerRow) => (row.categoryId === null ? "Transfer" : (categoryNames.get(row.categoryId) ?? "Tidak dikenal"));
  const detailOf = (row: LedgerRow) => [showWallet && wallets.length > 1 && walletNames.get(row.walletId), row.payee, row.reference, row.code].filter(Boolean).join(" · ");

  return (
    <div className="overflow-x-auto">
      <table className="w-full tabular-nums">
        <thead className="border-b border-line text-left text-xs text-muted">
          <tr>
            <th className={CELL}>Tanggal</th>
            <th className={CELL}>Keterangan</th>
            <th className={`${CELL} max-lg:hidden`}>Kategori</th>
            <th className={MONEY}>Jumlah</th>
            <th className={`${MONEY} max-sm:hidden`}>Saldo</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.key}>
              <td className={`${CELL} whitespace-nowrap`}>{formatDay(row.date)}</td>
              <td className={CELL}>
                {row.categoryId === null ? (
                  row.title
                ) : (
                  <Link href={hrefWith(ROUTES.cash, { month, q: row.code })} className="hover:text-accent">
                    {row.title}
                  </Link>
                )}
                <span className="text-xs text-muted max-lg:block lg:ml-2">
                  <span className="lg:hidden">{categoryOf(row)} · </span>
                  {detailOf(row)}
                </span>
              </td>
              <td className={`${CELL} text-muted max-lg:hidden`}>{categoryOf(row)}</td>
              <td className={`${MONEY} ${row.amount > 0 ? "text-good" : ""}`}>
                {row.amount > 0 && "+"}
                {formatRupiah(row.amount)}
                {row.balance !== null && <span className="block text-xs text-muted sm:hidden">Saldo {formatRupiah(row.balance)}</span>}
              </td>
              <td className={`${MONEY} font-semibold max-sm:hidden ${row.balance !== null && row.balance < 0 ? "text-danger" : ""}`}>
                {row.balance === null ? "-" : formatRupiah(row.balance)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
