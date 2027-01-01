"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { shiftMonth } from "@/domain/calendar";
import { formatDate, formatMonthLong } from "@/lib/format";
import { requestNavigation } from "@/lib/unsaved-guard";

interface DateParamInputProps {
  kind: "month" | "date";
  value: string;
  /** Nama parameter di URL, kalau berbeda dari jenisnya. */
  param?: string;
  label?: string;
}

const BOX = "min-h-9 rounded-lg border border-line bg-card font-medium hover:border-muted";
const MONTHS_AFTER = 6;
const MONTHS_BEFORE = 24;

/** Pemilih bulan atau tanggal yang menyimpan pilihannya di URL. Tulisannya selalu bahasa Indonesia, apa pun bahasa browsernya. */
export function DateParamInput({ kind, value, param = kind, label = kind === "month" ? "Bulan" : "Tanggal" }: DateParamInputProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const change = (input: HTMLInputElement | HTMLSelectElement) => {
    const next = input.value;
    if (!next) return;
    const params = new URLSearchParams(searchParams);
    params.set(param, next);
    params.delete("page");
    requestNavigation(
      () => router.push(`${pathname}?${params}`, { scroll: false }),
      () => {
        input.value = value;
      },
    );
  };

  if (kind === "month") {
    // Daftar, bukan <input type="month">, karena Safari dan Firefox tidak punya pemilih bulan.
    const months = Array.from({ length: MONTHS_AFTER + MONTHS_BEFORE + 1 }, (_, i) => shiftMonth(value, MONTHS_AFTER - i));
    return (
      <select key={value} aria-label={label} defaultValue={value} onChange={(event) => change(event.target)} className={`${BOX} cursor-pointer px-3`}>
        {months.map((month) => (
          <option key={month} value={month}>
            {formatMonthLong(month)}
          </option>
        ))}
      </select>
    );
  }
  // Isian aslinya baru terlihat saat dipakai, supaya yang mengetik tanggal tetap melihat ketikannya.
  return (
    <span className={`${BOX} relative inline-flex items-center px-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent`}>
      <span aria-hidden>{formatDate(value)}</span>
      <input
        key={value}
        type="date"
        aria-label={label}
        defaultValue={value}
        onChange={(event) => change(event.target)}
        onClick={(event) => openPicker(event.currentTarget)}
        className="absolute inset-0 w-full cursor-pointer rounded-lg bg-card px-2 opacity-0 outline-none focus-visible:opacity-100"
      />
    </span>
  );
}

function openPicker(input: HTMLInputElement) {
  try {
    input.showPicker();
  } catch (error) {
    // Browser lama tidak punya showPicker. Tanggalnya tetap bisa diketik.
    console.warn(error);
  }
}
