import { Card } from "@/components/Card";
import { cashValue } from "@/domain/finance";
import type { CashTransaction } from "@/domain/types";
import { formatDate, formatRupiah, formatUsd } from "@/lib/format";
import { PayoutDialog, type PayoutDialogProps } from "./PayoutDialog";

interface PayoutListProps extends Omit<PayoutDialogProps, "payout"> {
  title: string;
  subtitle: string;
  empty: string;
  payouts: CashTransaction[];
  /** Tambahan di atas daftar, misalnya pembagian komisi. */
  children?: React.ReactNode;
}

export function PayoutList({ title, subtitle, empty, payouts, children, ...dialog }: PayoutListProps) {
  const walletNames = new Map(dialog.wallets.map((w) => [w.id, w.name]));
  const usernames = new Map(dialog.accounts.map((a) => [a.id, `@${a.username}`]));
  return (
    <Card title={title} subtitle={subtitle} action={<PayoutDialog {...dialog} />}>
      {children}
      {payouts.length === 0 && <p className="text-muted">{empty}</p>}
      <ul className="divide-y divide-line">
        {payouts.toReversed().map((t) => (
          <li key={t.id} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1">
              <span className="block">{usernames.get(t.payoutAccountId ?? "") ?? t.description}</span>
              <span className="text-xs text-muted">
                {[formatDate(t.date), t.code, walletNames.get(t.walletId), t.reference].filter(Boolean).join(" · ")}
              </span>
            </span>
            <span className="text-right tabular-nums">
              <b className="block">{formatRupiah(cashValue(t))}</b>
              {t.payoutGross !== null && <span className="block text-xs text-muted">potongan {formatRupiah(t.payoutGross - cashValue(t))}</span>}
              {t.payoutUsd !== null && <span className="text-xs text-muted">{formatUsd(t.payoutUsd)}</span>}
            </span>
            <PayoutDialog {...dialog} payout={t} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
