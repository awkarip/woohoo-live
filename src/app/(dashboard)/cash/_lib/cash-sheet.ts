import { cashValue, netCash, sumCash } from "@/domain/finance";
import type { CashCategory, CashTransaction } from "@/domain/types";
import type { ExcelSheet, ExcelValue } from "@/lib/excel";

/**
 * Semua transaksi satu bulan, urut tanggal. Total hanya untuk yang boleh melihat keuangan,
 * karena total officer tidak lengkap tanpa gaji.
 */
export function cashSheet(transactions: CashTransaction[], categories: CashCategory[], showTotals: boolean): ExcelSheet {
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const total = (label: string, value: number): ExcelValue[] => [null, null, label, null, null, null, null, value];
  return {
    name: "Kas",
    columns: [
      { title: "Tanggal", kind: "date", width: 13 },
      { title: "Kode", kind: "text", width: 10 },
      { title: "Keterangan", kind: "text", width: 36 },
      { title: "Kategori", kind: "text", width: 30 },
      { title: "Tipe", kind: "text", width: 9 },
      { title: "Qty", kind: "decimal", width: 9 },
      { title: "Nominal", kind: "rupiah", width: 18 },
      { title: "Jumlah", kind: "rupiah", width: 18 },
    ],
    rows: transactions
      .toSorted((a, b) => a.date.localeCompare(b.date) || a.code.localeCompare(b.code, "id", { numeric: true }))
      .map((t) => [
        t.date,
        t.code,
        t.description,
        names.get(t.categoryId) ?? "Tidak dikenal",
        t.type === "income" ? "Masuk" : "Keluar",
        t.qty,
        t.amount,
        t.type === "income" ? cashValue(t) : -cashValue(t),
      ]),
    footer: showTotals
      ? [
          total("Total masuk", sumCash(transactions, "income")),
          total("Total keluar", -sumCash(transactions, "expense")),
          total("Selisih", netCash(transactions)),
        ]
      : [],
  };
}
