/** Karyawan selain host. Gajinya tetap per orang, tidak memakai skema koin. */
import type { Checked } from "./finance-input";
import { parseWhole } from "./parse-input";
import { fail, MAX_AMOUNT } from "./parse-result";
import { advanceRemaining } from "./payroll";
import type { ActiveStatus, Debt } from "./types";

export const PAY_TYPES = ["monthly", "daily", "project"] as const;
export type PayType = (typeof PAY_TYPES)[number];

export const DIVISIONS = ["MANAGER", "TALENT MANAGER", "TIM PRODUKSI"] as const;
export type Division = (typeof DIVISIONS)[number];

export const DIVISION_LABELS: Record<Division, string> = { MANAGER: "Manager", "TALENT MANAGER": "Talent Manager", "TIM PRODUKSI": "Tim Produksi" };
/** Host punya tabel sendiri, jadi divisinya tidak disimpan. */
export const HOST_DIVISION = "Host";
export const divisionLabel = (division: Division | null): string => (division ? DIVISION_LABELS[division] : "Belum ada divisi");
/** Urutan tampil di jadwal dan absensi. */
export const DIVISION_ORDER = [HOST_DIVISION, ...DIVISIONS.map(divisionLabel), divisionLabel(null)];

export interface Staff {
  id: string;
  code: string;
  name: string;
  /** Jabatan, contoh "Manager". Boleh kosong. */
  position: string;
  /** null hanya untuk data lama. */
  division: Division | null;
  payType: PayType;
  /** Per bulan atau per hari. Selalu 0 untuk yang dibayar per proyek. */
  rate: number;
  status: Exclude<ActiveStatus, "PERLU KONFIRMASI">;
}
export type StaffInput = Omit<Staff, "id" | "code">;

/** Isian owner untuk satu karyawan di satu bulan. */
export interface StaffPayslipInput {
  /** Menggantikan gaji pokok, misalnya kalau baru masuk tengah bulan. Untuk proyek, ini total nilainya. */
  baseOverride: number | null;
  /** Hari kerja, untuk yang dibayar harian. */
  units: number;
  extraBonus: number;
  deduction: number;
  tax: number;
  advance: number;
  note: string;
}

export interface StaffAmounts {
  payType: PayType;
  rate: number;
  units: number;
  base: number;
  extra: number;
  gross: number;
  deduction: number;
  advance: number;
  tax: number;
  deductions: number;
  net: number;
}

export interface PaidStaffPayslip {
  date: string;
  position: string;
  amounts: StaffAmounts;
  /** Uang keluar dikurangi pelunasan kasbon di Kas. */
  cashNet: number;
}

export interface StaffPayslip {
  staffId: string;
  month: string;
  input: StaffPayslipInput;
  paid: PaidStaffPayslip | null;
}

export const EMPTY_STAFF_PAYSLIP: StaffPayslipInput = {
  baseOverride: null,
  units: 0,
  extraBonus: 0,
  deduction: 0,
  tax: 0,
  advance: 0,
  note: "",
};

const NORMAL_BASE: Record<PayType, (rate: number, units: number) => number> = {
  monthly: (rate) => rate,
  daily: (rate, units) => rate * units,
  project: () => 0,
};

export function computeStaffPay({ payType, rate }: Pick<Staff, "payType" | "rate">, input: StaffPayslipInput): StaffAmounts {
  const { units, extraBonus: extra, deduction, advance, tax } = input;
  const base = input.baseOverride ?? NORMAL_BASE[payType](rate, units);
  const gross = base + extra;
  const deductions = deduction + advance + tax;
  return { payType, rate, units, base, extra, gross, deduction, advance, tax, deductions, net: gross - deductions };
}

export interface StaffPayrollRow {
  staff: Staff;
  position: string;
  input: StaffPayslipInput;
  amounts: StaffAmounts;
  paid: PaidStaffPayslip | null;
  /** Sisa kasbon sekarang. */
  advanceRemaining: number;
}

/** Semua karyawan aktif, ditambah yang nonaktif tapi punya slip di bulan itu. */
export function buildStaffPayroll(staff: Staff[], payslips: StaffPayslip[], debts: Debt[]): StaffPayrollRow[] {
  return staff
    .flatMap((person): StaffPayrollRow[] => {
      const slip = payslips.find((p) => p.staffId === person.id);
      if (!slip && person.status !== "AKTIF") return [];
      const input = slip?.input ?? EMPTY_STAFF_PAYSLIP;
      const paid = slip?.paid ?? null;
      return [
        {
          staff: person,
          position: paid?.position ?? person.position,
          input,
          amounts: paid?.amounts ?? computeStaffPay(person, input),
          paid,
          advanceRemaining: advanceRemaining(debts, person.id),
        },
      ];
    })
    .toSorted((a, b) => a.staff.name.localeCompare(b.staff.name, "id"));
}

/** Yang per proyek hanya dihitung kalau memang ada proyeknya di bulan itu. */
export const countUnpaidStaff = (rows: StaffPayrollRow[]): number =>
  rows.filter((r) => !r.paid && (r.amounts.payType !== "project" || r.amounts.gross > 0)).length;

const MISSING_BASE: Record<PayType, string> = {
  monthly: "Gajinya nol, jadi tidak ada yang dibayar.",
  daily: "Isi dulu jumlah hari kerjanya.",
  project: "Isi dulu nilai proyek bulan ini.",
};

/** Alasan slip belum bisa dibayar, atau null kalau bisa. */
export function staffPaymentProblem(row: StaffPayrollRow): string | null {
  if (row.paid) return "Slip ini sudah dibayar.";
  if (row.amounts.gross === 0) return MISSING_BASE[row.amounts.payType];
  if (row.amounts.net < 0) return "Gaji bersihnya minus. Kurangi potongannya.";
  if (row.amounts.net + row.amounts.advance === 0) return "Gajinya nol, jadi tidak ada yang dibayar.";
  if (row.amounts.advance > row.advanceRemaining) return "Potongan kasbon lebih besar dari sisa kasbonnya.";
  return null;
}

export function parseStaff(form: Record<keyof StaffInput, string>): Checked<StaffInput> {
  const name = form.name.trim().replace(/\s+/g, " ");
  const position = form.position.trim();
  const division = DIVISIONS.find((d) => d === form.division);
  const payType = PAY_TYPES.find((t) => t === form.payType);
  const rate = parseWhole(form.rate);
  if (!name) return fail("Isi nama karyawan.");
  if (name.length > 60 || position.length > 60) return fail("Nama dan jabatan paling panjang 60 huruf.");
  if (!division) return fail("Pilih divisinya.");
  if (!payType) return fail("Pilih cara digaji.");
  if (!rate.ok || (rate.value ?? 0) > MAX_AMOUNT) return fail("Gaji harus angka tanpa koma, contoh 3.000.000.");
  if (payType !== "project" && !rate.value) return fail(payType === "daily" ? "Isi bayaran per hari." : "Isi gaji per bulan.");
  const status = form.status === "NONAKTIF" ? "NONAKTIF" : "AKTIF";
  return { ok: true, value: { name, position, division, payType, rate: payType === "project" ? 0 : (rate.value ?? 0), status } };
}

/** Kosong berarti 0. Gaji pokok yang kosong berarti memakai gaji normalnya. */
export function parseStaffPayslip(form: Record<keyof StaffPayslipInput, string>): Checked<StaffPayslipInput> {
  const values = { baseOverride: 0, units: 0, extraBonus: 0, deduction: 0, tax: 0, advance: 0 };
  for (const key of ["baseOverride", "units", "extraBonus", "deduction", "tax", "advance"] as const) {
    const parsed = parseWhole(form[key]);
    if (!parsed.ok) return fail("Isi dengan angka tanpa koma, contoh 250.000.");
    if ((parsed.value ?? 0) > MAX_AMOUNT) return fail("Nominal terlalu besar.");
    values[key] = parsed.value ?? 0;
  }
  if (values.units > 31) return fail("Hari kerja paling banyak 31.");
  const note = form.note.trim();
  if (note.length > 300) return fail("Catatan paling panjang 300 huruf.");
  return { ok: true, value: { ...values, baseOverride: form.baseOverride.trim() ? values.baseOverride : null, note } };
}
