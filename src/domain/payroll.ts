/** Hitung gaji host. Semua tarif berasal dari aturan yang diisi owner, tidak ada yang ditulis di sini. */
import type { PayrollRules } from "./payroll-rules";
import { incompleteReason, latenessMinutes, totalCoins, totalDuration, totalUsd } from "./session";
import type { CashCategory, CashTransaction, Debt, Host, HostType, LiveSession, SessionStatus } from "./types";
import { shiftMonth } from "./calendar";
import { debtRemaining } from "./debt";
import { isWithin } from "./period";

/** Isian owner untuk satu host di satu bulan. */
export interface PayslipInput {
  /** Menggantikan gaji pokok dari skema koin, misalnya gaji percobaan yang sudah disepakati. */
  baseOverride: number | null;
  /** Uang Saweria yang diterima. Host mendapat bagiannya sesuai aturan. */
  saweria: number;
  extraBonus: number;
  tax: number;
  /** Potongan untuk kasbon. */
  advance: number;
  note: string;
}

/** Isi slip. Disimpan apa adanya saat dibayar, jadi slip lama tidak ikut berubah. */
export interface PayslipAmounts {
  present: number;
  sick: number;
  leave: number;
  off: number;
  absent: number;
  lateMin: number;
  liveMin: number;
  coins: number;
  base: number;
  sosbuzz: number;
  validDay: number;
  dailyCoin: number;
  contractBonus: number;
  extra: number;
  gross: number;
  lateFine: number;
  absentFine: number;
  violation: number;
  advance: number;
  tax: number;
  deductions: number;
  /** Dibulatkan ke ribuan. Bisa minus kalau potongannya lebih besar. */
  net: number;
}

export interface PaidPayslip {
  date: string;
  hostType: HostType;
  amounts: PayslipAmounts;
  /** Uang keluar dikurangi pelunasan kasbon di Kas. Beda dari `net` kalau kasnya diubah. */
  cashNet: number;
}

export interface Payslip {
  hostId: string;
  month: string;
  input: PayslipInput;
  paid: PaidPayslip | null;
}

export const EMPTY_PAYSLIP: PayslipInput = { baseOverride: null, saweria: 0, extraBonus: 0, tax: 0, advance: 0, note: "" };

const NET_ROUNDING = 1000;

/** Gaji pokok dari total koin sebulan. */
export function schemeBase(coins: number, rules: PayrollRules): number {
  if (coins < rules.baseMinCoins) return Math.round(coins * rules.basePerCoin);
  if (coins < rules.baseTier1Coins) return rules.baseTier1Pay;
  if (coins < rules.baseTier2Coins) return rules.baseTier2Pay;
  return rules.baseTier3Pay + (Math.floor(coins / rules.baseTier2Coins) - 1) * rules.baseStepPay;
}

export function dailyCoinBonus(coins: number, rules: PayrollRules): number {
  if (coins >= rules.dailyTier2Coins) return rules.dailyTier2Bonus;
  return coins > rules.dailyTier1Coins ? rules.dailyTier1Bonus : 0;
}

/** Selisih nilai koin dengan USD yang diterima, biasanya karena pelanggaran. */
export const violationLoss = (session: LiveSession, rules: PayrollRules): number =>
  Math.max(0, Math.round(totalCoins(session) * rules.coinValue - totalUsd(session) * rules.violationRate));

export function computePayslip(type: HostType, sessions: LiveSession[], rules: PayrollRules, input: PayslipInput): PayslipAmounts {
  const sum = (pick: (s: LiveSession) => number) => sessions.reduce((total, s) => total + pick(s), 0);
  const days = (status: SessionStatus) => sum((s) => (s.status === status ? 1 : 0));
  // Bayaran training sudah tetap untuk seluruh masa training, tanpa bonus dan denda.
  const isTraining = type === "TRAINING";
  const unlessTraining = (amount: number) => (isTraining ? 0 : Math.round(amount));

  const coins = sum(totalCoins);
  const present = days("HADIR");
  const absent = days("TANPA KETERANGAN");
  const lateMin = sum(latenessMinutes);
  const liveMin = sum(totalDuration);
  const isValidDay = present >= rules.validDays || liveMin >= rules.validHours * 60;

  const base = input.baseOverride ?? (isTraining ? rules.trainingPay : schemeBase(coins, rules));
  const sosbuzz = unlessTraining((input.saweria * rules.saweriaSharePct) / 100);
  const validDay = unlessTraining(isValidDay ? rules.validDayBonus : 0);
  const dailyCoin = unlessTraining(sum((s) => dailyCoinBonus(totalCoins(s), rules)));
  const contractBonus = type === "KONTRAK" ? Math.round((coins * rules.coinValue * rules.contractBonusPct) / 100) : 0;
  const gross = base + sosbuzz + validDay + dailyCoin + contractBonus + input.extraBonus;

  const lateFine = unlessTraining(lateMin * rules.lateFinePerMinute);
  const absentFine = unlessTraining(absent * rules.absentFine);
  const violation = unlessTraining(sum((s) => violationLoss(s, rules)));
  const deductions = lateFine + absentFine + violation + input.advance + input.tax;

  return {
    present,
    sick: days("SAKIT"),
    leave: days("IZIN"),
    off: days("LIBUR"),
    absent,
    lateMin,
    liveMin,
    coins,
    base,
    sosbuzz,
    validDay,
    dailyCoin,
    contractBonus,
    extra: input.extraBonus,
    gross,
    lateFine,
    absentFine,
    violation,
    advance: input.advance,
    tax: input.tax,
    deductions,
    net: Math.round((gross - deductions) / NET_ROUNDING) * NET_ROUNDING,
  };
}

export interface PayrollRow {
  host: Host;
  hostType: HostType;
  input: PayslipInput;
  amounts: PayslipAmounts;
  paid: PaidPayslip | null;
  /** Sisa kasbon sekarang. */
  advanceRemaining: number;
  /** Hal yang bisa membuat gajinya salah. Kosong untuk slip yang sudah dibayar. */
  warnings: string[];
}

interface PayrollSource {
  month: string;
  /** Bulan sekarang, untuk menandai bulan yang belum selesai. */
  thisMonth: string;
  hosts: Host[];
  sessions: LiveSession[];
  payslips: Payslip[];
  debts: Debt[];
  rules: PayrollRules;
}

/** `personId` adalah ID host atau karyawan. */
const openAdvances = (debts: Debt[], personId: string): Debt[] =>
  debts
    .filter((d) => d.kind === "advance" && (d.hostId === personId || d.staffId === personId) && debtRemaining(d) > 0)
    .toSorted((a, b) => a.date.localeCompare(b.date) || a.code.localeCompare(b.code, "id", { numeric: true }));

/** Sisa semua kasbon seorang host atau karyawan. */
export const advanceRemaining = (debts: Debt[], personId: string): number =>
  openAdvances(debts, personId).reduce((sum, d) => sum + debtRemaining(d), 0);

function warningsOf(host: Host, sessions: LiveSession[], isMonthOver: boolean): string[] {
  const incomplete = sessions.filter((s) => incompleteReason(s) !== null).length;
  const rejected = sessions.filter((s) => s.review?.result === "rejected").length;
  const withoutUsd = sessions.filter((s) => s.accounts.some((a) => a.coins > 0 && a.usd === 0)).length;
  return [
    !isMonthOver && "Bulan ini belum selesai, jadi angkanya masih berubah.",
    host.type === "BELUM DIISI" && "Tipe host belum diisi, jadi bonus kontrak tidak dihitung.",
    host.type === "TRAINING" && "Bayaran training berlaku untuk seluruh masa training. Pastikan belum pernah dibayar.",
    incomplete > 0 && `${incomplete} data live belum lengkap.`,
    rejected > 0 && `${rejected} data live ditolak dan belum diperbaiki.`,
    withoutUsd > 0 && `${withoutUsd} hari punya koin tapi USD-nya kosong, jadi potongan pelanggarannya terlalu besar.`,
  ].filter((warning) => warning !== false);
}

/** Telat selama ini lebih sering karena tukar shift yang jadwalnya belum diganti. */
export const LONG_LATE_MIN = 60;

export interface LongLate {
  session: LiveSession;
  host: Host;
  lateMin: number;
  fine: number;
}

/** Hari telat lebih dari satu jam yang gajinya belum dibayar. Terlama di atas. */
export function longLates(rows: PayrollRow[], sessions: LiveSession[], rules: PayrollRules): LongLate[] {
  const hosts = new Map(rows.filter((r) => !r.paid && r.hostType !== "TRAINING").map((r) => [r.host.id, r.host]));
  return sessions
    .flatMap((session): LongLate[] => {
      const host = hosts.get(session.hostId);
      const lateMin = latenessMinutes(session);
      return host && lateMin > LONG_LATE_MIN ? [{ session, host, lateMin, fine: Math.round(lateMin * rules.lateFinePerMinute) }] : [];
    })
    .toSorted((a, b) => b.lateMin - a.lateMin || a.session.date.localeCompare(b.session.date));
}

/** Satu baris per host yang punya data live atau slip di bulan itu. Koin terbanyak di atas. */
export function buildPayroll({ month, thisMonth, hosts, sessions, payslips, debts, rules }: PayrollSource): PayrollRow[] {
  return hosts
    .flatMap((host): PayrollRow[] => {
      const own = sessions.filter((s) => s.hostId === host.id);
      const slip = payslips.find((p) => p.hostId === host.id);
      if (own.length === 0 && !slip) return [];
      const input = slip?.input ?? EMPTY_PAYSLIP;
      const paid = slip?.paid ?? null;
      return [
        {
          host,
          hostType: paid?.hostType ?? host.type,
          input,
          amounts: paid?.amounts ?? computePayslip(host.type, own, rules, input),
          paid,
          advanceRemaining: advanceRemaining(debts, host.id),
          warnings: paid ? [] : warningsOf(host, own, month < thisMonth),
        },
      ];
    })
    .toSorted((a, b) => b.amounts.coins - a.amounts.coins || a.host.name.localeCompare(b.host.name, "id"));
}

export interface Repayment {
  debtId: string;
  amount: number;
}

/** Membagi potongan kasbon, mulai dari kasbon terlama. null kalau melebihi sisanya. */
export function allocateAdvance(debts: Debt[], personId: string, amount: number): Repayment[] | null {
  let left = amount;
  const repayments: Repayment[] = [];
  for (const debt of openAdvances(debts, personId)) {
    if (left === 0) break;
    const part = Math.min(left, debtRemaining(debt));
    repayments.push({ debtId: debt.id, amount: part });
    left -= part;
  }
  return left === 0 ? repayments : null;
}

/** Gaji hanya boleh memakai kategori yang tertutup untuk manager. */
export const salaryCategories = (categories: CashCategory[]): CashCategory[] =>
  categories.filter((c) => c.type === "expense" && c.isSensitive && c.inProfitLoss);

/** Gaji sebulan biasanya keluar antara tanggal 16 bulan itu dan tanggal 15 bulan depannya. */
const PAYDAY_FROM = "16";
const PAYDAY_TO = "15";

/** Uang gaji bulan itu yang diketik langsung di Kas. Kalau slipnya ikut dibayar, gajinya tercatat dua kali. */
export function typedSalaries(month: string, cash: CashTransaction[], categories: CashCategory[]): CashTransaction[] {
  const salary = new Set(salaryCategories(categories).map((c) => c.id));
  const span = { from: `${month}-${PAYDAY_FROM}`, to: `${shiftMonth(month, 1)}-${PAYDAY_TO}` };
  return cash.filter((t) => t.type === "expense" && !t.fromSlip && salary.has(t.categoryId) && isWithin(span, t.date));
}

/** Alasan slip belum bisa dibayar, atau null kalau bisa. */
export function paymentProblem(row: PayrollRow): string | null {
  if (row.paid) return "Slip ini sudah dibayar.";
  if (row.amounts.net < 0) return "Gaji bersihnya minus. Kurangi potongan, atau tambah bonus.";
  if (row.amounts.net + row.amounts.advance === 0) return "Gajinya nol, jadi tidak ada yang dibayar.";
  if (row.amounts.advance > row.advanceRemaining) return "Potongan kasbon lebih besar dari sisa kasbonnya.";
  return null;
}
