import Link from "next/link";
import { Card } from "@/components/Card";
import { groupIncome } from "@/domain/payout";
import type { CashTransaction, TiktokAccount } from "@/domain/types";
import { formatRupiah, PAYOUT_LABELS } from "@/lib/format";

interface IncomeAccountsProps {
  /** Uang dari TikTok yang mau dirinci. */
  cash: CashTransaction[];
  accounts: TiktokAccount[];
  activeAccount?: string;
  hrefFor: (kind: string, accountId: string) => string;
}

/** Uang TikTok per jenis dan akun, lengkap dengan potongannya. Diklik untuk melihat transaksinya. */
export function IncomeAccounts({ cash, accounts, activeAccount, hrefFor }: IncomeAccountsProps) {
  const usernames = new Map(accounts.map((a) => [a.id, a.username]));
  const rows = groupIncome(cash).filter((row) => row.kind === "gift" || row.kind === "sosbuzz");
  if (rows.length === 0) return null;
  return (
    <Card title="Per akun TikTok" subtitle="Uang yang diterima, setelah potongan.">
      <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
        {rows.map((row) => {
          const { kind, accountId } = row;
          const deduction = row.gross - row.received;
          const content = (
            <>
              <span className="min-w-0">
                <span className={`block truncate font-medium ${accountId ? "" : "text-warn"}`}>{accountId ? `@${usernames.get(accountId) ?? "tidak dikenal"}` : "Akun belum dipilih"}</span>
                <span className="block text-xs text-muted">{[kind && PAYOUT_LABELS[kind], `${row.count} kali`].filter(Boolean).join(" · ")}</span>
              </span>
              <span className="text-right whitespace-nowrap tabular-nums">
                <b className="block font-semibold">{formatRupiah(row.received)}</b>
                {deduction > 0 && <span className="block text-xs text-muted">potongan {formatRupiah(deduction)}</span>}
              </span>
            </>
          );
          const style = "flex items-center justify-between gap-3 rounded-lg px-2 py-1.5";
          return (
            <li key={`${kind}-${accountId}`} className="-mx-2">
              {kind && accountId ? (
                <Link href={hrefFor(kind, accountId)} scroll={false} aria-current={accountId === activeAccount ? "true" : undefined} className={`${style} ${accountId === activeAccount ? "bg-accent-soft" : "hover:bg-page"}`}>
                  {content}
                </Link>
              ) : (
                <div className={style}>{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
