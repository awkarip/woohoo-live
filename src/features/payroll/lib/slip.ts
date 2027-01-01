import type { PartnerKind } from "@/domain/creator";
import { paymentProblem, type PayrollRow } from "@/domain/payroll";
import { staffPaymentProblem, type StaffPayrollRow } from "@/domain/staff";
import { formatDuration, formatLabel, formatNumber, formatRupiah, PAY_TYPE_LABELS } from "@/lib/format";
import { deductionLines, incomeLines, staffDeductionLines, staffIncomeLines, type Line } from "./payslip-lines";

/** Isi satu slip, dengan bentuk yang sama untuk semua penerima. */
export interface Slip {
  kind: "host" | "staff" | PartnerKind;
  /** Judul di slip, contoh "Slip gaji". */
  title: string;
  id: string;
  name: string;
  role: string;
  factsTitle: string;
  facts: [label: string, value: string][];
  income: Line[];
  deductions: Line[];
  gross: number;
  deductionTotal: number;
  net: number;
  netLabel: string;
  advance: number;
  note: string;
  paid: { date: string; cashNet: number } | null;
  /** Alasan belum bisa dibayar. */
  problem: string | null;
  warnings: string[];
  advanceRemaining: number;
}

export function hostSlip(row: PayrollRow): Slip {
  const { host, hostType, input, amounts: a, paid, warnings, advanceRemaining } = row;
  return {
    kind: "host",
    title: "Slip gaji",
    id: host.id,
    name: host.name,
    role: formatLabel(hostType),
    factsTitle: "Kehadiran dan live",
    facts: [
      ["Hadir", `${a.present} hari`],
      ["Sakit", `${a.sick} hari`],
      ["Izin", `${a.leave} hari`],
      ["Libur", `${a.off} hari`],
      ["Tanpa keterangan", `${a.absent} hari`],
      ["Terlambat", formatDuration(a.lateMin)],
      ["Durasi live", formatDuration(a.liveMin)],
      ["Total koin", formatNumber(a.coins)],
    ],
    income: incomeLines(a),
    deductions: deductionLines(a),
    gross: a.gross,
    deductionTotal: a.deductions,
    net: a.net,
    netLabel: "Gaji bersih (dibulatkan)",
    advance: a.advance,
    note: input.note,
    paid,
    problem: paid ? null : paymentProblem(row),
    warnings,
    advanceRemaining,
  };
}

export function staffSlip(row: StaffPayrollRow): Slip {
  const { staff, position, input, amounts: a, paid, advanceRemaining } = row;
  const facts: Slip["facts"] = [["Cara digaji", PAY_TYPE_LABELS[a.payType]]];
  if (a.payType === "monthly") facts.push(["Gaji per bulan", formatRupiah(a.rate)]);
  if (a.payType === "daily") facts.push(["Bayaran per hari", formatRupiah(a.rate)], ["Hari kerja", `${a.units} hari`]);
  return {
    kind: "staff",
    title: "Slip gaji",
    id: staff.id,
    name: staff.name,
    role: position || "Karyawan",
    factsTitle: "Dasar gaji",
    facts,
    income: staffIncomeLines(a),
    deductions: staffDeductionLines(a),
    gross: a.gross,
    deductionTotal: a.deductions,
    net: a.net,
    netLabel: "Gaji bersih",
    advance: a.advance,
    note: input.note,
    paid,
    problem: paid ? null : staffPaymentProblem(row),
    warnings: [],
    advanceRemaining,
  };
}
