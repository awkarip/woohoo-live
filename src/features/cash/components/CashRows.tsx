import { itemsTotal, itemValue } from "@/domain/cash-items";
import { cashValue } from "@/domain/finance";
import type { CashCategory, CashTransaction, TiktokAccount, Wallet } from "@/domain/types";
import { formatDay, formatDecimalInput, formatMonth, formatRupiah } from "@/lib/format";
import { CashDialog } from "./CashDialog";
import { ItemsDialog } from "./ItemsDialog";
import { ReceiptDialog } from "./ReceiptDialog";

export interface CashRowsProps {
  transactions: CashTransaction[];
  categories: CashCategory[];
  wallets: Wallet[];
  accounts: TiktokAccount[];
  isClosed: boolean;
  /** Uang keluar punya satu tombol lagi. Dihitung dari seluruh daftar, supaya nominalnya lurus di semua hari. */
  hasExpense: boolean;
  /** Dipakai kalau barisnya tidak dikelompokkan per hari. */
  showDate?: boolean;
}

/** Contoh: @akun · Live Des 2026 · Potongan Rp6.500. Akun yang sudah tertulis di keterangan tidak diulang. */
function payoutLabel(t: CashTransaction, username: string | undefined): string | null {
  if (!t.payoutKind || !t.payoutMonth) return null;
  const account = username && !t.description.includes(`@${username}`) && `@${username}`;
  const deduction = t.payoutGross !== null && `Potongan ${formatRupiah(t.payoutGross - cashValue(t))}`;
  return [account, `Live ${formatMonth(t.payoutMonth)}`, deduction].filter(Boolean).join(" · ");
}

export function CashRows({ transactions, categories, wallets, accounts, isClosed, hasExpense, showDate }: CashRowsProps) {
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const usernames = new Map(accounts.map((a) => [a.id, a.username]));
  const walletNames = new Map(wallets.map((w) => [w.id, w.name]));
  // Nama yang sama dengan keterangannya tidak ditulis dua kali.
  const categoryOf = (t: CashTransaction) => {
    const name = names.get(t.categoryId) ?? "Tidak dikenal";
    return name.toLowerCase() !== t.description.trim().toLowerCase() && name;
  };

  return (
    <ul className="divide-y divide-line">
      {transactions.map((t) => (
        <li key={t.id} className={`grid grid-cols-[1fr_auto] items-center gap-x-4 px-4 py-2 ${hasExpense ? "sm:grid-cols-[1fr_auto_190px]" : "sm:grid-cols-[1fr_auto_132px]"}`}>
          <div className={`min-w-0 ${t.type === "income" ? "max-sm:row-span-2" : ""}`}>
            <p className="font-medium wrap-break-word">
              {t.description}
              {t.type === "expense" && t.payee && <span className="font-normal"> ke {t.payee}</span>}
            </p>
            <p className="text-xs text-muted">
              {[showDate && formatDay(t.date), categoryOf(t), wallets.length > 1 && (walletNames.get(t.walletId) ?? "Tidak dikenal"), t.type === "income" && t.payee, t.reference].filter(Boolean).join(" · ")}
            </p>
            {t.payoutKind && <p className="text-xs text-muted">{payoutLabel(t, usernames.get(t.payoutAccountId ?? ""))}</p>}
            {t.items.length > 0 && <ItemLines transaction={t} />}
            {t.note && <p className="text-xs text-muted">Catatan: {t.note}</p>}
          </div>
          <p className={`text-right font-semibold whitespace-nowrap tabular-nums ${t.type === "income" ? "text-good" : ""}`}>
            {cashValue(t) !== 0 && (t.type === "income" ? "+" : "-")}
            {formatRupiah(cashValue(t))}
          </p>
          <div className={`flex items-center justify-end gap-x-3 whitespace-nowrap ${t.type === "expense" ? "max-sm:col-span-2" : ""}`}>
            {t.type === "expense" && !isClosed && <ItemsDialog transaction={t} />}
            <ReceiptDialog transaction={t} isClosed={isClosed} />
            <CashDialog categories={categories} wallets={wallets} accounts={accounts} transaction={t} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Isi nota. Selisihnya ditulis kalau belum semua dirinci, atau nominalnya diubah belakangan. */
function ItemLines({ transaction: t }: { transaction: CashTransaction }) {
  const rest = cashValue(t) - itemsTotal(t.items);
  return (
    <ul className="my-1 max-w-sm border-l-2 border-line pl-2.5 text-xs text-muted tabular-nums">
      {t.items.map((item, i) => (
        <li key={i} className="flex justify-between gap-3">
          <span className="min-w-0 wrap-break-word">{item.qty === 1 ? item.name : `${item.name} (${formatDecimalInput(item.qty)} × ${formatRupiah(item.price)})`}</span>
          <span className="whitespace-nowrap">{formatRupiah(itemValue(item))}</span>
        </li>
      ))}
      {rest !== 0 && <li className={rest < 0 ? "text-danger" : ""}>{rest > 0 ? `Belum dirinci ${formatRupiah(rest)}` : `Kelebihan ${formatRupiah(-rest)} dari nominalnya`}</li>}
    </ul>
  );
}
