import type { TiktokAccount, Wallet } from "@/domain/types";
import type { WithdrawalRow } from "@/domain/withdrawal";
import type { DraftRow } from "../hooks/useWithdrawals";

const INPUT = "block min-h-9 w-full min-w-0 rounded-lg border border-field bg-card px-2 text-base tabular-nums sm:text-sm";
const COLUMNS = "sm:grid-cols-[1.2fr_1fr_1fr_1.1fr_64px]";

interface WithdrawalRowsProps {
  rows: DraftRow[];
  accounts: TiktokAccount[];
  wallets: Wallet[];
  onChange: (id: number, changes: Partial<WithdrawalRow>) => void;
  onSplit: (accountId: string) => void;
  onRemove: (id: number) => void;
}

/** Satu baris per akun. Di HP, nama akun di atas isiannya. */
export function WithdrawalRows({ rows, accounts, wallets, onChange, onSplit, onRemove }: WithdrawalRowsProps) {
  const byId = new Map(accounts.map((a) => [a.id, a]));
  return (
    <div className="mt-4">
      <div aria-hidden className={`hidden gap-2 border-b border-line pb-1.5 text-xs font-medium text-muted sm:grid ${COLUMNS}`}>
        <span>Akun</span>
        <span>Uang diterima</span>
        <span>Sebelum potongan</span>
        <span>Masuk ke</span>
      </div>
      <ul className="max-h-[460px] divide-y divide-line overflow-y-auto">
        {rows.map((row) => {
          const account = byId.get(row.accountId);
          const name = `@${account?.username ?? ""}`;
          return (
            <li key={row.id} className={`grid grid-cols-2 items-center gap-2 py-1.5 max-sm:py-2.5 ${COLUMNS}`}>
              <span className={`min-w-0 truncate ${row.isSplit ? "pl-4 text-muted" : "font-medium"}`}>
                {name}
                {account?.status === "NONAKTIF" && <span className="text-xs text-muted"> nonaktif</span>}
              </span>
              <button
                type="button"
                aria-label={row.isSplit ? `Hapus baris tambahan ${name}` : `Pecah tarikan ${name}`}
                title={row.isSplit ? undefined : "Tambah baris untuk rekening atau tarikan lain"}
                onClick={() => (row.isSplit ? onRemove(row.id) : onSplit(row.accountId))}
                className="min-h-9 cursor-pointer text-right font-semibold text-accent sm:order-last"
              >
                {row.isSplit ? "Hapus" : "+ Pecah"}
              </button>
              <input aria-label={`Uang diterima ${name}`} placeholder="Diterima" value={row.received} onChange={(e) => onChange(row.id, { received: e.target.value })} autoComplete="off" className={INPUT} />
              <input aria-label={`Sebelum potongan ${name}`} placeholder="Boleh kosong" value={row.gross} onChange={(e) => onChange(row.id, { gross: e.target.value })} autoComplete="off" className={INPUT} />
              <select aria-label={`Rekening ${name}`} value={row.walletId} onChange={(e) => onChange(row.id, { walletId: e.target.value })} className={`${INPUT} max-sm:col-span-2`}>
                {wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
