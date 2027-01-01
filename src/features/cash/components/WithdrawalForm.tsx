"use client";

import { useState } from "react";
import { Toast, useToast } from "@/components/Toast";
import { UnsavedChanges } from "@/components/UnsavedChanges";
import { parseMoney } from "@/domain/parse-input";
import type { CashCategory, PayoutKind, TiktokAccount, Wallet } from "@/domain/types";
import { formatRupiah, PAYOUT_LABELS } from "@/lib/format";
import { useWithdrawals } from "../hooks/useWithdrawals";
import { CONTROL, LABEL } from "./quick-styles";
import { WithdrawalRows } from "./WithdrawalRows";

const KINDS = ["gift", "sosbuzz"] as const;

export interface WithdrawalFormProps {
  categories: CashCategory[];
  wallets: Wallet[];
  accounts: TiktokAccount[];
  payoutCategory: Record<PayoutKind, string>;
  /** Rekening terakhir tiap akun. Kuncinya ID akun. */
  lastWallet: Record<string, string>;
  defaultDate: string;
  defaultMonth: string;
}

const amountOf = (text: string): number => {
  const money = parseMoney(text);
  return money.ok ? (money.value ?? 0) : 0;
};

/** Mencatat tarikan dari banyak akun sekali simpan. Rekening tujuannya dipilih per baris. */
export function WithdrawalForm({ categories, wallets, accounts, payoutCategory, lastWallet, defaultDate, defaultMonth }: WithdrawalFormProps) {
  const [toast, showToast] = useToast();
  const [head, setHead] = useState({ kind: "gift" as (typeof KINDS)[number], month: defaultMonth, date: defaultDate, categoryId: payoutCategory.gift });
  const usable = wallets.filter((w) => w.status === "AKTIF");
  const fallback = usable.find((w) => w.isDefault)?.id ?? usable[0]?.id ?? "";
  // Akun nonaktif di bawah, karena saldo lamanya mungkin baru ditarik sekarang.
  const listed = accounts.toSorted((a, b) => a.status.localeCompare(b.status) || a.username.localeCompare(b.username));
  const walletFor = (accountId: string) => usable.find((w) => w.id === lastWallet[accountId])?.id ?? fallback;
  const { rows, state, isSaving, change, remove, split, save, clearState } = useWithdrawals(listed.map((a) => a.id), walletFor, showToast);

  const setField = (changes: Partial<typeof head>) => {
    setHead((before) => ({ ...before, ...changes }));
    clearState();
  };
  const filled = rows.filter((row) => row.received.trim() || row.gross.trim());
  const sumOf = (list: typeof rows) => list.reduce((sum, row) => sum + amountOf(row.received), 0);
  const perWallet = usable.map((w) => ({ ...w, total: sumOf(filled.filter((row) => row.walletId === w.id)) })).filter((w) => w.total > 0);
  const needsConfirmation = state.status === "confirm";

  return (
    <form
      aria-label="Tarik banyak akun"
      onSubmit={(event) => {
        event.preventDefault();
        save(head);
      }}
    >
      {(filled.length > 0 || rows.some((row) => row.isSplit)) && <UnsavedChanges />}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <label className={LABEL}>
          Jenis
          <select value={head.kind} onChange={(e) => { const kind = KINDS.find((k) => k === e.target.value) ?? "gift"; setField({ kind, categoryId: payoutCategory[kind] }); }} className={CONTROL}>
            {KINDS.map((kind) => <option key={kind} value={kind}>{PAYOUT_LABELS[kind]}</option>)}
          </select>
        </label>
        <label className={LABEL}>
          Untuk live bulan
          <input type="month" value={head.month} onChange={(e) => setField({ month: e.target.value })} required className={CONTROL} />
        </label>
        <label className={LABEL}>
          Tanggal masuk
          <input type="date" value={head.date} onChange={(e) => setField({ date: e.target.value })} required className={CONTROL} />
        </label>
        <label className={LABEL}>
          Kategori
          <select value={head.categoryId} onChange={(e) => setField({ categoryId: e.target.value })} required className={CONTROL}>
            <option value="">Pilih</option>
            {categories.filter((c) => c.type === "income").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      </div>
      <WithdrawalRows rows={rows} accounts={accounts} wallets={usable} onChange={change} onSplit={split} onRemove={remove} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="text-[13px] text-muted">
          <p className="text-sm text-ink">Total diterima <b className="tabular-nums">{formatRupiah(sumOf(filled))}</b></p>
          {perWallet.length > 0 && <p className="tabular-nums">{perWallet.map((w) => `${w.name} ${formatRupiah(w.total)}`).join(" · ")}</p>}
        </div>
        <button type="submit" disabled={isSaving || filled.length === 0} className="min-h-10 cursor-pointer rounded-lg bg-accent px-5 font-semibold text-on-accent hover:bg-accent-dark disabled:cursor-default disabled:opacity-60 max-sm:w-full">
          {isSaving ? "Menyimpan..." : needsConfirmation ? "Tetap simpan" : filled.length > 0 ? `Simpan ${filled.length} tarikan` : "Simpan"}
        </button>
      </div>
      {(state.status === "error" || needsConfirmation) && (
        <p role="alert" className={`mt-2 font-medium ${needsConfirmation ? "text-warn" : "text-danger"}`}>{state.message}</p>
      )}
      <Toast message={toast} />
    </form>
  );
}
