import Link from "next/link";
import { monthOf } from "@/domain/calendar";
import { cashValue } from "@/domain/finance";
import type { CashTransaction } from "@/domain/types";
import { formatDay, formatMonth, formatRupiah } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";

/** Mencegah gaji tercatat dua kali: sekali di Kas, sekali lagi saat slipnya dibayar. */
export function TypedSalaryNotice({ month, typed }: { month: string; typed: CashTransaction[] }) {
  const [first] = typed;
  if (!first) return null;
  return (
    <p className="rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-warn print:hidden">
      <b>Gaji {formatMonth(month)} sudah pernah dicatat langsung di Kas:</b> {typed.map((t) => `${t.description} ${formatRupiah(cashValue(t))} (${formatDay(t.date)})`).join(", ")}. Kalau orangnya sudah termasuk di situ, jangan catat
      pembayarannya lagi dari slip, supaya tidak tercatat dua kali.{" "}
      <Link href={hrefWith(ROUTES.cashExpense, { month: monthOf(first.date) })} className="font-semibold underline">
        Lihat di Kas
      </Link>
    </p>
  );
}
