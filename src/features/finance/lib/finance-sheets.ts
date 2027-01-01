import { shiftMonth } from "@/domain/calendar";
import type { ProfitSection } from "@/domain/profit-loss";
import { buildLedger, totalBalance, visibleWallets } from "@/domain/wallet";
import type { ExcelSheet, ExcelValue } from "@/lib/excel";
import { formatMonth, WALLET_TYPE_LABELS } from "@/lib/format";
import type { FinanceData } from "./load-finance";

const sectionRows = (label: string, section: ProfitSection): ExcelValue[][] => [
  ...section.groups.flatMap((group) => group.lines.map((line): ExcelValue[] => [label, group.name, line.name, line.current, line.previous])),
  [`Total ${label.toLowerCase()}`, null, null, section.current, section.previous],
];

function profitSheet({ report, month }: FinanceData): ExcelSheet {
  return {
    name: "Laba Rugi",
    columns: [
      { title: "Bagian", kind: "text", width: 20 },
      { title: "Kelompok", kind: "text", width: 24 },
      { title: "Kategori", kind: "text", width: 30 },
      { title: formatMonth(month), kind: "rupiah", width: 18 },
      { title: formatMonth(shiftMonth(month, -1)), kind: "rupiah", width: 18 },
    ],
    rows: [...sectionRows("Pendapatan", report.income), ...sectionRows("Biaya", report.expense)],
    footer: [
      ["Laba bersih", null, null, report.profit.current, report.profit.previous],
      ...report.excluded.map((line): ExcelValue[] => ["Di luar laba rugi", null, line.name, line.current, line.previous]),
    ],
  };
}

function balanceSheet({ wallets, start, end }: FinanceData): ExcelSheet {
  const known = start.size > 0;
  return {
    name: "Saldo Rekening",
    columns: [
      { title: "Rekening", kind: "text", width: 26 },
      { title: "Jenis", kind: "text", width: 14 },
      { title: "Saldo awal", kind: "rupiah", width: 18 },
      { title: "Saldo akhir", kind: "rupiah", width: 18 },
    ],
    rows: visibleWallets(wallets, end).map((w) => [
      w.name,
      WALLET_TYPE_LABELS[w.type],
      known ? (start.get(w.id) ?? 0) : null,
      known ? (end.get(w.id) ?? 0) : null,
    ]),
    footer: known ? [["Total", null, totalBalance(start), totalBalance(end)]] : [],
  };
}

function ledgerSheet({ wallets, start, cash, transfers, categories }: FinanceData): ExcelSheet {
  const categoryNames = new Map(categories.map((c) => [c.id, c.name]));
  // Per rekening, supaya saldo berjalannya bisa dicocokkan dengan mutasi bank.
  const rows = wallets.flatMap((wallet) =>
    buildLedger({ walletId: wallet.id, wallets, start, cash, transfers }).rows.map((row): ExcelValue[] => [
      wallet.name,
      row.date,
      row.code,
      row.title,
      row.categoryId === null ? "Transfer" : (categoryNames.get(row.categoryId) ?? "Tidak dikenal"),
      row.payee,
      row.reference,
      row.amount,
      row.balance,
    ]),
  );
  return {
    name: "Buku Kas",
    columns: [
      { title: "Rekening", kind: "text", width: 22 },
      { title: "Tanggal", kind: "date", width: 13 },
      { title: "Kode", kind: "text", width: 10 },
      { title: "Keterangan", kind: "text", width: 34 },
      { title: "Kategori", kind: "text", width: 26 },
      { title: "Penerima / pengirim", kind: "text", width: 24 },
      { title: "Nomor bukti / catatan", kind: "text", width: 24 },
      { title: "Jumlah", kind: "rupiah", width: 18 },
      { title: "Saldo", kind: "rupiah", width: 18 },
    ],
    rows,
  };
}

export const financeSheets = (data: FinanceData): ExcelSheet[] => [profitSheet(data), balanceSheet(data), ledgerSheet(data)];
