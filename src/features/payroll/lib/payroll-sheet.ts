import type { PayrollRow } from "@/domain/payroll";
import type { StaffPayrollRow } from "@/domain/staff";
import type { ExcelColumn, ExcelSheet, ExcelValue } from "@/lib/excel";
import { formatLabel, PAY_TYPE_LABELS } from "@/lib/format";
import { deductionLines, incomeLines } from "./payslip-lines";

const rupiah = (title: string): ExcelColumn => ({ title, kind: "rupiah", width: 18 });
const whole = (title: string): ExcelColumn => ({ title, kind: "whole", width: 12 });

export function payrollSheet(rows: PayrollRow[]): ExcelSheet {
  const money = rows.map(({ amounts: a }) => [
    ...incomeLines(a).map(([, amount]) => amount),
    a.gross,
    ...deductionLines(a).map(([, amount]) => amount),
    a.deductions,
    a.net,
  ]);
  const sample = rows[0]?.amounts;
  const incomeTitles = sample ? incomeLines(sample).map(([label]) => rupiah(label)) : [];
  const deductionTitles = sample ? deductionLines(sample).map(([label]) => rupiah(label)) : [];
  const totals = money[0]?.map((_, i) => money.reduce((sum, line) => sum + (line[i] ?? 0), 0)) ?? [];
  return {
    name: "Gaji Host",
    columns: [
      { title: "Host", kind: "text", width: 22 },
      { title: "Tipe", kind: "text", width: 14 },
      ...["Hadir", "Sakit", "Izin", "Libur", "Tanpa keterangan"].map(whole),
      { title: "Terlambat", kind: "duration", width: 12 },
      { title: "Durasi live", kind: "duration", width: 12 },
      whole("Koin"),
      ...incomeTitles,
      rupiah("Gaji kotor"),
      ...deductionTitles,
      rupiah("Total potongan"),
      rupiah("Gaji bersih"),
      { title: "Dibayar", kind: "date", width: 13 },
      { title: "Catatan", kind: "text", width: 30 },
    ],
    rows: rows.map(({ host, hostType, amounts: a, paid, input }, i): ExcelValue[] => [
      host.name, formatLabel(hostType), a.present, a.sick, a.leave, a.off, a.absent, a.lateMin, a.liveMin, a.coins,
      ...(money[i] ?? []),
      paid?.date ?? null,
      input.note,
    ]),
    footer: rows.length ? [["Total", null, null, null, null, null, null, null, null, null, ...totals, null, null]] : [],
  };
}

export function staffSheet(rows: StaffPayrollRow[]): ExcelSheet {
  const money = rows.map(({ amounts: a }) => [a.base, a.extra, a.gross, a.deduction, a.advance, a.tax, a.deductions, a.net]);
  const totals = money[0]?.map((_, i) => money.reduce((sum, line) => sum + (line[i] ?? 0), 0)) ?? [];
  return {
    name: "Gaji Karyawan",
    columns: [
      { title: "Karyawan", kind: "text", width: 22 },
      { title: "Jabatan", kind: "text", width: 18 },
      { title: "Cara digaji", kind: "text", width: 14 },
      whole("Hari kerja"),
      ...["Gaji pokok", "Bonus", "Gaji kotor", "Potongan", "Kasbon", "PPh 21", "Total potongan", "Gaji bersih"].map(rupiah),
      { title: "Dibayar", kind: "date", width: 13 },
      { title: "Catatan", kind: "text", width: 30 },
    ],
    rows: rows.map(({ staff, position, amounts: a, paid, input }, i): ExcelValue[] => [
      staff.name, position, PAY_TYPE_LABELS[a.payType], a.payType === "daily" ? a.units : null, ...(money[i] ?? []), paid?.date ?? null, input.note,
    ]),
    footer: rows.length ? [["Total", null, null, null, ...totals, null, null]] : [],
  };
}
