/** Laporan pendapatan dan biaya: kas dijumlahkan per asal, akun, kategori, penerima, atau rekening. */
import { cashValue } from "./finance";
import { grossValue } from "./payout";
import type { CashCategory, CashTransaction, CashType } from "./types";

export interface ReportTotals {
  count: number;
  /** Sebelum potongan saat ditarik. */
  gross: number;
  total: number;
  /** Transaksi terbesar. */
  largest: number;
  previous: number;
  /** Banyaknya transaksi yang belum ada bukti. */
  noReceipt: number;
}

export interface ReportRow extends ReportTotals {
  key: string;
  name: string;
}

export const REPORT_SORTS = ["name", "count", "average", "largest", "total"] as const;
export type ReportSort = (typeof REPORT_SORTS)[number];

/** Hanya kas yang dihitung di laba rugi, supaya totalnya sama dengan halaman Laba rugi. */
export function operatingCash(cash: CashTransaction[], categories: CashCategory[], type: CashType): CashTransaction[] {
  const ids = new Set(categories.filter((c) => c.inProfitLoss).map((c) => c.id));
  return cash.filter((t) => t.type === type && ids.has(t.categoryId));
}

export function cashTotals(cash: CashTransaction[], previous: CashTransaction[]): ReportTotals {
  const sum = (list: CashTransaction[], value: (t: CashTransaction) => number) => list.reduce((total, t) => total + value(t), 0);
  return {
    count: cash.length,
    gross: sum(cash, grossValue),
    total: sum(cash, cashValue),
    largest: cash.reduce((max, t) => Math.max(max, cashValue(t)), 0),
    previous: sum(previous, cashValue),
    noReceipt: cash.filter((t) => !t.hasReceipt).length,
  };
}

export const averageOf = ({ count, total }: Pick<ReportTotals, "count" | "total">): number => (count === 0 ? 0 : total / count);

/** Yang hanya ada di masa pembanding ikut tampil dengan nilai nol, supaya totalnya cocok. */
export function reportRows(cash: CashTransaction[], previous: CashTransaction[], keyOf: (t: CashTransaction) => string, nameOf: (key: string) => string): ReportRow[] {
  const now = Map.groupBy(cash, keyOf);
  const before = Map.groupBy(previous, keyOf);
  return [...new Set([...now.keys(), ...before.keys()])].map((key) => ({ key, name: nameOf(key), ...cashTotals(now.get(key) ?? [], before.get(key) ?? []) }));
}

export function sortReport(rows: ReportRow[], sort: ReportSort, direction: "asc" | "desc"): ReportRow[] {
  const sign = direction === "asc" ? 1 : -1;
  const byName = (a: ReportRow, b: ReportRow) => a.name.localeCompare(b.name, "id", { numeric: true });
  if (sort === "name") return rows.toSorted((a, b) => sign * byName(a, b));
  const value = (row: ReportRow) => (sort === "average" ? averageOf(row) : row[sort]);
  return rows.toSorted((a, b) => sign * (value(a) - value(b)) || b.previous - a.previous || byName(a, b));
}
