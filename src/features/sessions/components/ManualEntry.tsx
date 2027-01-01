"use client";

import { Chevron } from "@/components/Chevron";

const FOLD_ID = "manual-entry";
export const manualRowId = (hostId: string) => `manual-${hostId}`;

/** Cadangan kalau host tidak bisa lapor. Dilipat, bukan dihapus dari halaman, supaya isiannya tidak hilang. */
export function ManualEntry({ note, children }: { note: string; children: React.ReactNode }) {
  return (
    <details id={FOLD_ID} className="group">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl border border-line bg-card px-4 py-3 group-open:mb-3 hover:border-muted sm:px-5 [&::-webkit-details-marker]:hidden">
        <Chevron className="group-open:rotate-0" />
        <span className="min-w-0">
          <b>Isi manual</b>
          <span className="ml-2 text-[13px] text-muted">{note}</span>
        </span>
      </summary>
      {children}
    </details>
  );
}

/** Membuka form manual langsung di baris host itu. */
export function OpenManual({ hostId, hostName }: { hostId: string; hostName: string }) {
  const open = () => {
    const fold = document.getElementById(FOLD_ID);
    if (fold instanceof HTMLDetailsElement) fold.open = true;
    const row = document.getElementById(manualRowId(hostId));
    row?.scrollIntoView({ block: "center" });
    row?.querySelector("select")?.focus({ preventScroll: true });
  };
  return (
    <button type="button" onClick={open} aria-label={`Isi manual ${hostName}`} className="cursor-pointer px-1 py-1 text-[13px] font-medium whitespace-nowrap text-muted hover:text-accent">
      Isi manual
    </button>
  );
}
