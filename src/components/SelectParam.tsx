"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { requestNavigation } from "@/lib/unsaved-guard";

interface SelectParamProps {
  label: string;
  /** Nama parameter di URL. */
  param: string;
  value: string;
  /** Yang pertama adalah pilihan awal, jadi tidak ditulis di URL. */
  options: { value: string; label: string }[];
  /** Parameter lain yang ikut dilepas, karena bergantung pada pilihan ini. */
  clears?: string[];
}

/** Daftar pilihan yang disimpan di URL. */
export function SelectParam({ label, param, value, options, clears = [] }: SelectParamProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const change = (next: string) => {
    const params = new URLSearchParams(searchParams);
    if (next === options[0]?.value) params.delete(param);
    else params.set(param, next);
    for (const name of ["page", ...clears]) params.delete(name);
    requestNavigation(() => router.push(`${pathname}?${params}`, { scroll: false }), () => undefined);
  };

  return (
    <select aria-label={label} value={value} onChange={(event) => change(event.target.value)} className="min-h-9 max-w-full cursor-pointer rounded-lg border border-line bg-card px-3 font-medium hover:border-muted">
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
