"use client";

import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import { saveWithdrawals } from "@/data/finance-actions";
import type { FormState } from "@/domain/form-state";
import type { WithdrawalForm, WithdrawalRow } from "@/domain/withdrawal";

export interface DraftRow extends WithdrawalRow {
  id: number;
  /** Baris tambahan untuk akun yang sama. */
  isSplit: boolean;
}

const IDLE: FormState = { status: "idle" };

/** Isian tabel tarikan. `walletFor` memberi rekening awal tiap akun. */
export function useWithdrawals(accountIds: string[], walletFor: (accountId: string) => string, onSaved: (message: string) => void) {
  const [rows, setRows] = useState<DraftRow[]>(() => accountIds.map((accountId, id) => ({ id, accountId, walletId: walletFor(accountId), gross: "", received: "", isSplit: false })));
  const [state, setState] = useState<FormState>(IDLE);
  const [isSaving, startSaving] = useTransition();
  const edit = (next: (before: DraftRow[]) => DraftRow[]) => {
    setRows(next);
    setState(IDLE);
  };

  const change = (id: number, changes: Partial<WithdrawalRow>) => edit((before) => before.map((row) => (row.id === id ? { ...row, ...changes } : row)));
  const remove = (id: number) => edit((before) => before.filter((row) => row.id !== id));
  /** Baris baru ditaruh setelah baris terakhir akun itu. */
  const split = (accountId: string) =>
    edit((before) => {
      const last = before.findLastIndex((row) => row.accountId === accountId);
      const id = Math.max(...before.map((row) => row.id)) + 1;
      return before.toSpliced(last + 1, 0, { id, accountId, walletId: before[last]?.walletId ?? "", gross: "", received: "", isSplit: true });
    });

  const save = (form: Omit<WithdrawalForm, "rows">) =>
    startSaving(async () => {
      try {
        const sent = rows.map(({ accountId, walletId, gross, received }) => ({ accountId, walletId, gross, received }));
        const next = await saveWithdrawals({ ...form, rows: sent }, state.status === "confirm" ? state.confirmed : "");
        setState(next);
        if (next.status !== "saved") return;
        // Rekeningnya tetap, untuk tarikan berikutnya.
        setRows((before) => before.filter((row) => !row.isSplit).map((row) => ({ ...row, gross: "", received: "" })));
        onSaved(next.message);
      } catch (error) {
        unstable_rethrow(error);
        console.error(error);
        setState({ status: "error", message: "Belum tersimpan. Periksa koneksi internet, lalu coba lagi." });
      }
    });

  return { rows, state, isSaving, change, remove, split, save, clearState: () => setState(IDLE) };
}
