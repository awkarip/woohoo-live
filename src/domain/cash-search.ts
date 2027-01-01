import { cashValue } from "./finance";
import type { CashTransaction } from "./types";

/** Semua kata harus ada di tulisan atau nominalnya. Kata kosong selalu cocok. */
export function matchesQuery(texts: (string | undefined)[], value: number, query: string): boolean {
  const text = texts.join("\n").toLowerCase();
  // `1.500.000` dan `1500000` sama saja.
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => text.includes(word) || (/^[\d.]+$/.test(word) && String(value).includes(word.replaceAll(".", ""))));
}

/**
 * Mencari di semua tulisan transaksi dan nominalnya. Semua kata harus ada, urutannya bebas.
 * `extra` untuk nama di luar transaksi, misalnya kategori dan akun.
 */
export function searchCash(cash: CashTransaction[], query: string, extra: (t: CashTransaction) => (string | undefined)[]): CashTransaction[] {
  return cash.filter((t) => matchesQuery([t.code, t.description, t.payee, t.reference, t.note, ...t.items.map((i) => i.name), ...extra(t)], cashValue(t), query));
}
