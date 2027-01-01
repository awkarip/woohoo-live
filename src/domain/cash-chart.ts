/** Angka untuk grafik dan urutan daftar kas. */
import type { RankedCash } from "./cash-insight";
import { cashValue } from "./finance";
import type { CashTransaction } from "./types";

export const CASH_SORTS = ["newest", "oldest", "largest", "smallest", "name"] as const;
export type CashSort = (typeof CASH_SORTS)[number];

const byNewest = (a: CashTransaction, b: CashTransaction) => b.date.localeCompare(a.date) || b.code.localeCompare(a.code, "id", { numeric: true });

const COMPARE: Record<CashSort, (a: CashTransaction, b: CashTransaction) => number> = {
  newest: byNewest,
  oldest: (a, b) => byNewest(b, a),
  largest: (a, b) => cashValue(b) - cashValue(a) || byNewest(a, b),
  smallest: (a, b) => cashValue(a) - cashValue(b) || byNewest(a, b),
  name: (a, b) => a.description.localeCompare(b.description, "id", { numeric: true }) || byNewest(a, b),
};

export const sortCash = (cash: CashTransaction[], sort: CashSort): CashTransaction[] => cash.toSorted(COMPARE[sort]);

/** Jumlah berjalan: 10, 5, 20 menjadi 10, 15, 35. */
export function runningTotals(values: number[]): number[] {
  let total = 0;
  return values.map((value) => (total += value));
}

/** Yang terbesar di depan, sisanya menjadi satu baris "Lainnya" dengan kunci kosong. Jumlahnya tidak berubah. */
export function topShares(rows: RankedCash[], limit: number): { key: string; name: string; amount: number }[] {
  const named = rows.filter((row) => row.key !== "" && row.current > 0).slice(0, limit);
  const rest = rows.filter((row) => !named.includes(row)).reduce((sum, row) => sum + row.current, 0);
  const shares = named.map(({ key, name, current }) => ({ key, name, amount: current }));
  return rest > 0 ? [...shares, { key: "", name: "Lainnya", amount: rest }] : shares;
}
