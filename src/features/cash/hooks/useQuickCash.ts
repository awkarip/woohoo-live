"use client";

import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import { saveCash } from "@/data/finance-actions";
import type { CashSuggestion } from "@/domain/cash-insight";
import type { FormState } from "@/domain/form-state";
import type { CashType, PayoutKind } from "@/domain/types";

export interface Draft {
  type: CashType;
  description: string;
  amount: string;
  categoryId: string;
  walletId: string;
  payee: string;
  date: string;
  /** Kosong berarti bukan uang TikTok. */
  payoutKind: PayoutKind | "";
  payoutMonth: string;
  payoutAccountId: string;
  payoutGross: string;
}

const IDLE: FormState = { status: "idle" };

/** Isian form cepat. Setelah tersimpan, tanggal, rekening, dan jenis uangnya tetap supaya bisa langsung mencatat lagi. */
export function useQuickCash(defaults: Pick<Draft, "type" | "walletId" | "date" | "payoutKind" | "payoutMonth" | "categoryId">, onSaved: (message: string) => void) {
  const [draft, setDraft] = useState<Draft>({ description: "", amount: "", payee: "", payoutAccountId: "", payoutGross: "", ...defaults });
  const [state, setState] = useState<FormState>(IDLE);
  // Mengosongkan isian tambahan dan fotonya.
  const [round, setRound] = useState(0);
  const [isSaving, startSaving] = useTransition();

  const change = (changes: Partial<Draft>) => {
    setDraft((before) => ({ ...before, ...changes }));
    setState(IDLE);
  };
  const pick = ({ description, categoryId, walletId, payee }: CashSuggestion) => change({ description, categoryId, walletId, payee });

  const save = (form: FormData) =>
    startSaving(async () => {
      try {
        const next = await saveCash(IDLE, form);
        setState(next);
        if (next.status !== "saved") return;
        setDraft((before) => ({
          ...before,
          description: "",
          amount: "",
          categoryId: before.payoutKind ? before.categoryId : "",
          payee: "",
          payoutAccountId: "",
          payoutGross: "",
        }));
        setRound((n) => n + 1);
        onSaved(next.message);
      } catch (error) {
        unstable_rethrow(error);
        console.error(error);
        setState({ status: "error", message: "Belum tersimpan. Periksa koneksi internet, lalu coba lagi." });
      }
    });

  const isTouched = Boolean(draft.description.trim() || draft.amount.trim() || draft.payoutAccountId || draft.payoutGross.trim());
  return { draft, state, round, isSaving, isTouched, change, pick, save };
}
