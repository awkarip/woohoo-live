"use client";

import { useRef } from "react";
import { Toast, useToast } from "@/components/Toast";
import { UnsavedChanges } from "@/components/UnsavedChanges";
import { matchSuggestions, type CashSuggestion } from "@/domain/cash-insight";
import { parseMoney } from "@/domain/parse-input";
import type { CashCategory, CashType, PayoutKind, TiktokAccount, Wallet } from "@/domain/types";
import { formatRupiah, formatRupiahShort } from "@/lib/format";
import { useQuickCash } from "../hooks/useQuickCash";
import { CONTROL, LABEL } from "./quick-styles";
import { QuickCashDetails } from "./QuickCashDetails";
import { IncomeKinds, QuickPayoutFields } from "./QuickPayoutFields";

const TYPES = [
  { value: "expense", label: "Uang keluar" },
  { value: "income", label: "Uang masuk" },
] as const;
const CHIPS = 6;

export interface QuickCashProps {
  categories: CashCategory[];
  wallets: Wallet[];
  accounts: TiktokAccount[];
  suggestions: CashSuggestion[];
  /** Kategori yang biasa dipakai untuk tiap jenis uang TikTok. */
  payoutCategory: Record<PayoutKind, string>;
  defaultType: CashType;
  /** Halaman khusus uang masuk atau keluar tidak perlu memilih jenisnya lagi. */
  canSwitch: boolean;
  defaultDate: string;
  defaultMonth: string;
}

/** Mencatat kas langsung di halaman, tanpa membuka dialog. */
export function QuickCash({ categories, wallets, accounts, suggestions, payoutCategory, defaultType, canSwitch, defaultDate, defaultMonth }: QuickCashProps) {
  const [toast, showToast] = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const amount = useRef<HTMLInputElement>(null);
  const usable = wallets.filter((w) => w.status === "AKTIF");
  // Uang masuk paling sering dari koin.
  const ofType = (type: CashType) =>
    type === "income" ? { type, payoutKind: "gift" as const, categoryId: payoutCategory.gift } : { type, payoutKind: "" as const, categoryId: "" };
  const walletId = usable.find((w) => w.isDefault)?.id ?? usable[0]?.id ?? "";
  const defaults = { ...ofType(defaultType), date: defaultDate, payoutMonth: defaultMonth, walletId };
  const { draft, state, round, isSaving, isTouched, change, pick, save } = useQuickCash(defaults, (message) => {
    showToast(message);
    formRef.current?.querySelector<HTMLElement>("[data-start]")?.focus();
  });
  const kind = draft.payoutKind;
  const chips = kind ? [] : matchSuggestions(suggestions, draft.type, draft.description, CHIPS);
  const money = parseMoney(draft.amount);
  const needsConfirmation = state.status === "confirm";

  const choose = (suggestion: CashSuggestion) => {
    const isUsable = usable.some((w) => w.id === suggestion.walletId);
    pick(isUsable ? suggestion : { ...suggestion, walletId: draft.walletId });
    amount.current?.focus();
  };

  return (
    <form
      ref={formRef}
      aria-label="Catat kas"
      onSubmit={(event) => {
        event.preventDefault();
        save(new FormData(event.currentTarget));
      }}
    >
      {isTouched && <UnsavedChanges />}
      {canSwitch && (
        <div className="mb-3 flex gap-4 border-b border-line">
          {TYPES.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={draft.type === value}
              onClick={() => change(ofType(value))}
              className={`-mb-px min-h-9 cursor-pointer border-b-2 font-semibold ${draft.type === value ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {draft.type === "income" && (
        <IncomeKinds value={kind} onChange={(next) => change({ payoutKind: next, categoryId: next && payoutCategory[next] })} />
      )}
      <input type="hidden" name="payoutKind" value={kind} />
      <div className={`grid grid-cols-2 items-start gap-3 lg:grid-cols-4 ${kind ? "" : "xl:grid-cols-[1.5fr_1.1fr_1fr_1.3fr_0.9fr_1.1fr_auto]"}`}>
        {kind ? (
          <QuickPayoutFields kind={kind} draft={draft} accounts={accounts} onChange={change} />
        ) : (
          <>
            <label className={`${LABEL} max-lg:col-span-2`}>
              {draft.type === "expense" ? "Buat apa?" : "Dari apa?"}
              <input data-start name="description" value={draft.description} onChange={(e) => change({ description: e.target.value })} maxLength={300} autoComplete="off" required className={CONTROL} />
            </label>
            <label className={`${LABEL} max-lg:col-span-2`}>
              {draft.type === "expense" ? "Ke siapa?" : "Dari siapa?"}
              <input name="payee" value={draft.payee} onChange={(e) => change({ payee: e.target.value })} maxLength={100} autoComplete="off" placeholder="Boleh kosong" className={CONTROL} />
            </label>
          </>
        )}
        <label className={LABEL}>
          {kind ? "Uang diterima" : "Nominal"}
          <input ref={amount} name="amount" value={draft.amount} onChange={(e) => change({ amount: e.target.value })} placeholder="250rb" autoComplete="off" required className={`${CONTROL} tabular-nums`} />
          <span className="mt-0.5 block min-h-4 text-xs tabular-nums">{money.ok && money.value ? formatRupiah(money.value) : ""}</span>
        </label>
        <label className={LABEL}>
          Kategori
          <select name="categoryId" value={draft.categoryId} onChange={(e) => change({ categoryId: e.target.value })} required className={CONTROL}>
            <option value="">Pilih</option>
            {categories.filter((c) => c.type === draft.type).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          Rekening
          <select name="walletId" value={draft.walletId} onChange={(e) => change({ walletId: e.target.value })} required className={CONTROL}>
            {usable.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          Tanggal
          <input type="date" name="date" value={draft.date} onChange={(e) => change({ date: e.target.value })} required className={CONTROL} />
        </label>
        <button type="submit" disabled={isSaving} className="min-h-10 cursor-pointer rounded-lg bg-accent px-5 font-semibold text-on-accent hover:bg-accent-dark disabled:opacity-60 max-lg:col-span-2 lg:mt-[23px]">
          {isSaving ? "Menyimpan..." : needsConfirmation ? "Tetap simpan" : "Simpan"}
        </button>
      </div>
      {chips.length > 0 && (
        <div className="mt-3 flex items-center gap-1.5 max-sm:overflow-x-auto max-sm:pb-1 sm:flex-wrap">
          <span className="mr-1 shrink-0 text-[13px] text-muted">Pernah dicatat</span>
          {chips.map((chip) => (
            <button
              key={chip.description}
              type="button"
              onClick={() => choose(chip)}
              className="min-h-8 max-w-64 shrink-0 cursor-pointer truncate rounded-full border border-line px-3 text-[13px] font-medium hover:border-accent"
            >
              {chip.description} <span className="font-normal text-muted">{formatRupiahShort(chip.amount)}</span>
            </button>
          ))}
        </div>
      )}
      <QuickCashDetails key={round} isPayout={kind !== ""} payee={draft.payee} onPayee={(payee) => change({ payee })} />
      <input type="hidden" name="confirmed" value={needsConfirmation ? state.confirmed : ""} />
      {(state.status === "error" || needsConfirmation) && (
        <p role="alert" className={`mt-2 font-medium ${needsConfirmation ? "text-warn" : "text-danger"}`}>{state.message}</p>
      )}
      <Toast message={toast} />
    </form>
  );
}
