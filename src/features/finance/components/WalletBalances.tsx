import Link from "next/link";
import { Card } from "@/components/Card";
import { NUMBER_CELL } from "@/components/styles";
import { walletFlows } from "@/domain/finance-report";
import { formatRupiah, WALLET_TYPE_LABELS } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";
import type { FinanceData } from "../lib/load-finance";
import { TransferDialog } from "./TransferDialog";

const WIDE = `${NUMBER_CELL} max-md:hidden`;

/** Pergerakan tiap rekening, untuk dicocokkan dengan mutasi banknya. */
export function WalletBalances({ data }: { data: Pick<FinanceData, "wallets" | "start" | "cash" | "transfers" | "month"> }) {
  const { wallets, start, cash, transfers, month } = data;
  const isKnown = start.size > 0;
  const flows = walletFlows(wallets, start, cash, transfers);
  const total = (pick: (flow: (typeof flows)[number]) => number) => flows.reduce((sum, flow) => sum + pick(flow), 0);
  const balance = (value: number) => (isKnown ? formatRupiah(value) : "-");
  return (
    <Card title="Saldo rekening" subtitle="Klik nama rekening untuk melihat mutasinya." action={<TransferDialog wallets={wallets} month={month} />}>
      <div className="overflow-x-auto">
        <table className="w-full tabular-nums">
          <thead className="border-b border-line text-xs text-muted">
            <tr>
              <th className="px-1 py-2 text-left sm:px-2">Rekening</th>
              <th className={WIDE}>Saldo awal</th>
              <th className={WIDE}>Masuk</th>
              <th className={WIDE}>Keluar</th>
              <th className={WIDE}>Transfer</th>
              <th className={NUMBER_CELL}>Saldo akhir</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {flows.map(({ wallet, opening, moneyIn, moneyOut, transfer, closing }) => (
              <tr key={wallet.id}>
                <td className="px-1 py-2 sm:px-2">
                  <Link href={hrefWith(ROUTES.financeLedger, { month, wallet: wallet.id })} className="font-semibold hover:text-accent">
                    {wallet.name}
                  </Link>
                  <span className="ml-1.5 text-xs text-muted">{WALLET_TYPE_LABELS[wallet.type]}</span>
                </td>
                <td className={WIDE}>{balance(opening)}</td>
                <td className={WIDE}>{formatRupiah(moneyIn)}</td>
                <td className={WIDE}>{formatRupiah(moneyOut)}</td>
                <td className={WIDE}>{transfer === 0 ? "-" : formatRupiah(transfer)}</td>
                <td className={`${NUMBER_CELL} font-semibold ${closing < 0 ? "text-danger" : ""}`}>{balance(closing)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-muted font-bold">
            <tr>
              <td className="px-1 py-2 sm:px-2">Total</td>
              <td className={WIDE}>{balance(total((f) => f.opening))}</td>
              <td className={WIDE}>{formatRupiah(total((f) => f.moneyIn))}</td>
              <td className={WIDE}>{formatRupiah(total((f) => f.moneyOut))}</td>
              <td className={WIDE}>-</td>
              <td className={NUMBER_CELL}>{balance(total((f) => f.closing))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  );
}
