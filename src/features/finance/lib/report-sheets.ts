import { averageOf } from "@/domain/cash-report";
import { hostTotals, sortHosts, type HostResult } from "@/domain/host-result";
import type { CashType } from "@/domain/types";
import type { ExcelSheet, ExcelValue } from "@/lib/excel";
import { buildBreakdown, REPORT_GROUPS, type ReportGroup } from "./breakdown-view";
import type { HostResultData } from "./load-hosts";
import type { SummaryData } from "./load-summary";

const GROUPS: Record<ReportGroup, string> = { source: "Sumber", account: "Akun TikTok", category: "Kategori", group: "Kelompok", payee: "Penerima", wallet: "Rekening" };

/** Semua cara menjumlahkan ada di satu sheet, dibedakan kolom pertamanya. */
export function breakdownSheet(type: CashType, data: SummaryData): ExcelSheet {
  const isIncome = type === "income";
  return {
    name: isIncome ? "Pendapatan" : "Biaya",
    columns: [
      { title: "Menurut", kind: "text", width: 14 },
      { title: "Nama", kind: "text", width: 30 },
      { title: "Transaksi", kind: "whole", width: 11 },
      { title: "Rata-rata", kind: "rupiah", width: 18 },
      { title: "Terbesar", kind: "rupiah", width: 18 },
      { title: isIncome ? "Sebelum potongan" : "Tanpa bukti (transaksi)", kind: isIncome ? "rupiah" : "whole", width: 22 },
      { title: isIncome ? "Diterima" : "Total", kind: "rupiah", width: 18 },
      { title: "Periode sebelumnya", kind: "rupiah", width: 20 },
    ],
    rows: REPORT_GROUPS[type].flatMap((by) =>
      buildBreakdown(type, { by }, data).rows.map((row): ExcelValue[] => [GROUPS[by], row.name, row.count, Math.round(averageOf(row)), row.largest, isIncome ? row.gross : row.noReceipt, row.total, row.previous]),
    ),
  };
}

export function hostSheet({ rows }: HostResultData): ExcelSheet {
  const line = (r: HostResult): ExcelValue[] => [r.name, r.present, r.liveMin, r.coins, r.revenue, r.pay, r.result];
  return {
    name: "Hasil per Host",
    columns: [
      { title: "Host", kind: "text", width: 24 },
      { title: "Hadir", kind: "whole", width: 9 },
      { title: "Jam live", kind: "duration", width: 11 },
      { title: "Koin", kind: "whole", width: 13 },
      { title: "Perkiraan omzet", kind: "rupiah", width: 18 },
      { title: "Gaji", kind: "rupiah", width: 18 },
      { title: "Hasil", kind: "rupiah", width: 18 },
    ],
    rows: sortHosts(rows, "result", "desc").map(line),
    footer: [line(hostTotals(rows))],
  };
}
