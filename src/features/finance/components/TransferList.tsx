import { Card } from "@/components/Card";
import type { Wallet, WalletTransfer } from "@/domain/types";
import { formatDay, formatRupiah } from "@/lib/format";
import { TransferDialog } from "./TransferDialog";

interface TransferListProps {
  transfers: WalletTransfer[];
  wallets: Wallet[];
  month: string;
}

export function TransferList({ transfers, wallets, month }: TransferListProps) {
  const names = new Map(wallets.map((w) => [w.id, w.name]));
  const nameOf = (id: string) => names.get(id) ?? "Tidak dikenal";
  return (
    <Card
      title="Transfer antar rekening"
      subtitle={`${transfers.length} transfer di bulan ini.`}
      action={<TransferDialog wallets={wallets} month={month} />}
    >
      {transfers.length === 0 && <p className="py-4 text-center text-muted">Belum ada transfer di bulan ini.</p>}
      <ul className="divide-y divide-line">
        {transfers.toReversed().map((t) => (
          <li key={t.id} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1">
              <span className="block">
                {nameOf(t.fromId)} ke {nameOf(t.toId)}
              </span>
              <span className="text-xs text-muted">{[formatDay(t.date), t.code, t.note].filter(Boolean).join(" · ")}</span>
            </span>
            <b className="tabular-nums">{formatRupiah(t.amount)}</b>
            <TransferDialog wallets={wallets} month={month} transfer={t} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
