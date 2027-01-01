import type { PayslipAmounts } from "@/domain/payroll";
import type { StaffAmounts } from "@/domain/staff";

export type Line = [label: string, amount: number];

export const incomeLines = (a: PayslipAmounts): Line[] => [
  ["Gaji pokok", a.base],
  ["Sosbuzz", a.sosbuzz],
  ["Bonus valid day", a.validDay],
  ["Bonus koin harian", a.dailyCoin],
  ["Bonus kontrak", a.contractBonus],
  ["Bonus tambahan", a.extra],
];

export const deductionLines = (a: PayslipAmounts): Line[] => [
  ["Denda keterlambatan", a.lateFine],
  ["Denda tanpa keterangan", a.absentFine],
  ["Denda pelanggaran", a.violation],
  ["Kasbon", a.advance],
  ["PPh 21", a.tax],
];

export const staffIncomeLines = (a: StaffAmounts): Line[] => [
  ["Gaji pokok", a.base],
  ["Bonus", a.extra],
];

export const staffDeductionLines = (a: StaffAmounts): Line[] => [
  ["Potongan", a.deduction],
  ["Kasbon", a.advance],
  ["PPh 21", a.tax],
];
