import { can } from "./access";
import type { CashTransaction, CashType, Role } from "./types";
import { monthOf } from "./calendar";

/** Kurs per bulan, contoh `{ "2026-10": 16500 }`. */
export type RatesByMonth = Record<string, number>;

export interface OpeningBalance {
  /** Bulan pertama yang dicatat. */
  month: string;
  amount: number;
}

/** Kurs bulan itu. Kalau belum diisi, pakai kurs bulan terakhir sebelumnya. */
export function rateForMonth(rates: RatesByMonth, month: string): number | null {
  if (rates[month]) return rates[month];
  const previous = Object.keys(rates)
    .filter((key) => key < month && rates[key])
    .sort()
    .at(-1);
  return previous ? (rates[previous] ?? null) : null;
}

/** Omzet dalam rupiah. Jumlahkan USD dulu, baru panggil ini, supaya pembulatan hanya sekali. */
export const revenueRupiah = (usd: number, rate: number): number => Math.round(usd * rate);

export const cashValue = (transaction: CashTransaction): number => transaction.qty * transaction.amount;

export const sumCash = (transactions: CashTransaction[], type: CashType): number =>
  transactions.reduce((total, t) => (t.type === type ? total + cashValue(t) : total), 0);

/** Uang masuk dikurangi uang keluar. */
export const netCash = (transactions: CashTransaction[]): number =>
  sumCash(transactions, "income") - sumCash(transactions, "expense");

/** Saldo di awal `month`: saldo awal pertama ditambah semua transaksi sebelum bulan itu. */
export function openingBalanceFor(
  month: string,
  opening: OpeningBalance,
  transactions: CashTransaction[],
): number | null {
  if (month < opening.month) return null;
  const earlier = transactions.filter((t) => monthOf(t.date) >= opening.month && monthOf(t.date) < month);
  return opening.amount + netCash(earlier);
}

/** Saldo, laba/rugi, dan kategori sensitif hanya untuk owner. */
export const canSeeFinance = (role: Role): boolean => can(role, "finance");