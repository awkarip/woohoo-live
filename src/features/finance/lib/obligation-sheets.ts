import { debtPaid, debtRemaining, debtState } from "@/domain/debt";
import { investorCapital, type Investor } from "@/domain/investor";
import type { ExcelSheet, ExcelValue } from "@/lib/excel";
import { DEBT_LABELS, formatLabel, formatMonth } from "@/lib/format";
import type { DebtData, PayoutData } from "./load-obligations";

export const payoutSheet = ({ rows }: PayoutData): ExcelSheet => ({
  name: "Tarik Koin",
  columns: [
    { title: "Bulan live", kind: "text", width: 14 },
    { title: "USD live", kind: "decimal", width: 14 },
    { title: "Perkiraan omzet", kind: "rupiah", width: 18 },
    { title: "USD cair", kind: "decimal", width: 14 },
    { title: "Uang cair", kind: "rupiah", width: 18 },
    { title: "Selisih", kind: "rupiah", width: 18 },
  ],
  rows: rows.map((r) => [formatMonth(r.month), r.liveUsd, r.estimated, r.paidUsd, r.paidAmount, r.difference]),
});

export const accountPayoutSheet = ({ byAccount }: PayoutData): ExcelSheet => ({
  name: "Koin per Akun",
  columns: [
    { title: "Akun", kind: "text", width: 26 },
    { title: "Jumlah host", kind: "whole", width: 12 },
    { title: "USD live", kind: "decimal", width: 14 },
    { title: "Perkiraan", kind: "rupiah", width: 18 },
    { title: "Sudah ditarik", kind: "rupiah", width: 18 },
    { title: "Selisih", kind: "rupiah", width: 18 },
  ],
  rows: byAccount.map((r) => [r.username || "Akun belum dipilih", r.hosts, r.liveUsd, r.estimated, r.paid, r.difference]),
});

export const debtSheet = ({ debts, today, nameOf }: DebtData): ExcelSheet => ({
  name: "Utang Piutang",
  columns: [
    { title: "Kode", kind: "text", width: 10 },
    { title: "Jenis", kind: "text", width: 12 },
    { title: "Nama", kind: "text", width: 26 },
    { title: "Tanggal", kind: "date", width: 13 },
    { title: "Jatuh tempo", kind: "date", width: 13 },
    { title: "Jumlah", kind: "rupiah", width: 18 },
    { title: "Sudah dibayar", kind: "rupiah", width: 18 },
    { title: "Sisa", kind: "rupiah", width: 18 },
    { title: "Status", kind: "text", width: 20 },
    { title: "Catatan", kind: "text", width: 30 },
  ],
  rows: debts.map((d): ExcelValue[] => [
    d.code,
    DEBT_LABELS[d.kind],
    nameOf(d),
    d.date,
    d.dueDate,
    d.amount,
    debtPaid(d),
    debtRemaining(d),
    formatLabel(debtState(d, today)),
    d.note,
  ]),
});

export const investorSheet = (investors: Investor[]): ExcelSheet => ({
  name: "Investor",
  columns: [
    { title: "Kode", kind: "text", width: 10 },
    { title: "Nama", kind: "text", width: 26 },
    { title: "Modal masuk", kind: "rupiah", width: 18 },
    { title: "Dikembalikan", kind: "rupiah", width: 18 },
    { title: "Sisa modal", kind: "rupiah", width: 18 },
    { title: "Status", kind: "text", width: 14 },
    { title: "Catatan", kind: "text", width: 30 },
  ],
  rows: investors.map((i): ExcelValue[] => {
    const { paidIn, returned, remaining } = investorCapital(i);
    return [i.code, i.name, paidIn, returned, remaining, formatLabel(i.status), i.note];
  }),
});
