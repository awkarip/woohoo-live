"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { requestNavigation } from "@/lib/unsaved-guard";

/** Pemilih bulan atau tanggal yang menyimpan pilihannya di URL. */
export function DateParamInput({ kind, value }: { kind: "month" | "date"; value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const change = (input: HTMLInputElement) => {
    const next = input.value;
    if (!next) return;
    const params = new URLSearchParams(searchParams);
    params.set(kind, next);
    params.delete("page");
    requestNavigation(
      () => router.push(`${pathname}?${params}`, { scroll: false }),
      () => {
        input.value = value;
      },
    );
  };

  return (
    <input
      key={value}
      type={kind}
      aria-label={kind === "month" ? "Bulan" : "Tanggal"}
      defaultValue={value}
      onChange={(event) => change(event.target)}
      className="min-h-9 rounded-lg border border-[#cfcac4] bg-card px-2.5"
    />
  );
}
