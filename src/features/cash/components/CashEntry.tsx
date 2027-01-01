"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { QuickCash, type QuickCashProps } from "./QuickCash";
import { WithdrawalForm } from "./WithdrawalForm";

type Mode = "closed" | "single" | "many";

interface CashEntryProps extends Omit<QuickCashProps, "defaultType" | "canSwitch"> {
  view: "all" | "income" | "expense";
  lastWallet: Record<string, string>;
}

/** Tempat mencatat kas. Di Uang masuk awalnya terlipat, supaya grafik dan daftarnya langsung terlihat. */
export function CashEntry({ view, lastWallet, ...props }: CashEntryProps) {
  const isIncome = view === "income";
  const [mode, setMode] = useState<Mode>(isIncome ? "closed" : "single");
  // Yang sudah pernah dibuka hanya disembunyikan, supaya isiannya tidak hilang saat dilipat.
  const [opened, setOpened] = useState<Mode[]>([mode]);
  const toggle = (next: Mode) => {
    setMode(mode === next ? "closed" : next);
    setOpened((before) => [...new Set([...before, next])]);
  };
  const buttons = [
    { value: "single" as const, label: { income: "Catat uang masuk", expense: "Catat uang keluar", all: "Catat kas" }[view] },
    ...(isIncome && props.accounts.length > 1 ? [{ value: "many" as const, label: "Tarik banyak akun" }] : []),
  ];
  return (
    <section aria-label="Catat kas" className={mode === "closed" ? "" : "rounded-xl border border-line bg-card p-4"}>
      <div className="flex flex-wrap gap-2">
        {buttons.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-expanded={mode === value}
            onClick={() => toggle(value)}
            className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 font-semibold ${mode === value ? "border-transparent bg-accent-soft text-accent" : "border-line bg-card hover:border-muted"}`}
          >
            {label} <Icon name="chevron" className={`!size-4 ${mode === value ? "rotate-180" : ""}`} />
          </button>
        ))}
      </div>
      {opened.includes("single") && <div hidden={mode !== "single"} className="mt-3"><QuickCash {...props} defaultType={isIncome ? "income" : "expense"} canSwitch={view === "all"} /></div>}
      {opened.includes("many") && <div hidden={mode !== "many"} className="mt-4"><WithdrawalForm {...props} lastWallet={lastWallet} /></div>}
    </section>
  );
}
