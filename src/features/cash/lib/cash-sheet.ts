import { itemValue } from "@/domain/cash-items";
import { cashValue, netCash, sumCash } from "@/domain/finance";
import { grossValue } from "@/domain/payout";
import type { CashCategory, CashTransaction, TiktokAccount, Wallet } from "@/domain/types";
import type { ExcelSheet, ExcelValue } from "@/lib/excel";
import { formatMonth, PAYOUT_LABELS } from "@/lib/format";

/** Isi nota per barang, untuk transaksi yang sudah dirinci. */
export function itemsSheet(transactions: CashTransaction[], categories: CashCategory[]): ExcelSheet {
  const names = new Map(categories.map((c) => [c.id, c.name]));
  return {
    name: "Isi Nota",
    columns: [
      { title: "Tanggal", kind: "date", width: 13 },
      { title: "Kode", kind: "text", width: 10 },
      { title: "Keterangan", kind: "text", width: 36 },
      { title: "Kategori", kind: "text", width: 30 },
      { title: "Penerima", kind: "text", width: 24 },
      { title: "Barang", kind: "text", width: 36 },
      { title: "Jumlah", kind: "decimal", width: 10 },
      { title: "Harga satuan", kind: "rupiah", width: 18 },
      { title: "Total", kind: "rupiah", width: 18 },
    ],
    rows: transactions
      .toSorted((a, b) => a.date.localeCompare(b.date) || a.code.localeCompare(b.code, "id", { numeric: true }))
      .flatMap((t) => t.items.map((item) => [t.date, t.code, t.description, names.get(t.categoryId) ?? "Tidak dikenal", t.payee, item.name, item.qty, item.price, itemValue(item)])),
  };
}

/**
 * Semua transaksi satu bulan, urut tanggal. Total hanya untuk yang boleh melihat keuangan,
 * karena total manager tidak lengkap tanpa gaji.
 */
export function cashSheet(
  transactions: CashTransaction[],
  categories: CashCategory[],
  wallets: Wallet[],
  accounts: TiktokAccount[],
  showTotals: boolean,
): ExcelSheet {
  const usernames = new Map(accounts.map((a) => [a.id, `@${a.username}`]));
  const walletNames = new Map(wallets.map((w) => [w.id, w.name]));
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
      { title: "Rekening", kind: "text", width: 20 },
      { title: "Penerima / pengirim", kind: "text", width: 24 },
      { title: "Nomor bukti", kind: "text", width: 20 },
      { title: "Jenis uang masuk", kind: "text", width: 18 },
      { title: "Akun", kind: "text", width: 22 },
      { title: "Bulan live", kind: "text", width: 16 },
      { title: "Sebelum potongan", kind: "rupiah", width: 18 },
      { title: "Potongan", kind: "rupiah", width: 14 },
      { title: "USD cair", kind: "decimal", width: 12 },
      { title: "Foto nota", kind: "text", width: 11 },
      { title: "Catatan", kind: "text", width: 36 },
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
        walletNames.get(t.walletId) ?? "Tidak dikenal",
        t.payee,
        t.reference,
        t.payoutKind && PAYOUT_LABELS[t.payoutKind],
        usernames.get(t.payoutAccountId ?? "") ?? null,
        t.payoutMonth && formatMonth(t.payoutMonth),
        t.payoutGross,
        t.payoutGross === null ? null : grossValue(t) - cashValue(t),
        t.payoutUsd,
        t.hasReceipt ? "Ada" : null,
        t.note,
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
