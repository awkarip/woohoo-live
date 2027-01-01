/** Piutang, hutang, dan kasbon. Pembayarannya adalah transaksi kas yang menunjuk tagihan ini. */
import { cashValue, sumCash } from "./finance";
import type { CashCategory, CashTransaction, CashType, Debt, DebtKind } from "./types";

/** Arah kas yang melunasi. Hutang dilunasi dengan uang keluar, sisanya dengan uang masuk. */
export const settlementType = (kind: DebtKind): CashType => (kind === "payable" ? "expense" : "income");

/** Uang yang keluar atau masuk saat tagihannya dibuat, misalnya kasbon yang diberikan. */
export const principalType = (kind: DebtKind): CashType => (kind === "payable" ? "income" : "expense");

export const debtPaid = (debt: Debt): number => sumCash(debt.movements, settlementType(debt.kind));

export const debtRemaining = (debt: Debt): number => (debt.status === "BATAL" ? 0 : debt.amount - debtPaid(debt));

export type DebtState = "BELUM DIBAYAR" | "DICICIL" | "LEWAT JATUH TEMPO" | "LUNAS" | "BATAL";

export function debtState(debt: Debt, today: string): DebtState {
  if (debt.status === "BATAL") return "BATAL";
  if (debtRemaining(debt) <= 0) return "LUNAS";
  if (debt.dueDate !== null && debt.dueDate < today) return "LEWAT JATUH TEMPO";
  return debtPaid(debt) > 0 ? "DICICIL" : "BELUM DIBAYAR";
}

/** Kategori yang boleh dipakai. Kasbon tidak boleh terlihat manager atau mengubah laba. */
export const debtCategories = (categories: CashCategory[], kind: DebtKind, type: CashType): CashCategory[] =>
  categories.filter((c) => c.type === type && (kind !== "advance" || (c.isSensitive && !c.inProfitLoss)));

/** Pesan kalau tagihan dan kasnya tidak cocok. Aturannya sama dengan check_debt di database. */
export function debtProblem(debt: Debt): string | null {
  const paid = debtPaid(debt);
  const principal = sumCash(debt.movements, principalType(debt.kind));
  if (debt.status === "BATAL" && paid + principal > 0) return `${debt.code} sudah punya transaksi kas, jadi tidak bisa dibatalkan.`;
  if (paid > debt.amount) return `Pembayaran ${debt.code} melebihi jumlah tagihannya.`;
  if (principal !== 0 && principal !== debt.amount) {
    return `Uang awal ${debt.code} harus sama dengan jumlah tagihannya. Ubah lewat halaman Keuangan.`;
  }
  return null;
}

export interface DebtTotal {
  remaining: number;
  /** Jumlah tagihan yang belum lunas. */
  open: number;
  overdue: number;
}

export function debtTotals(debts: Debt[], today: string): Record<DebtKind, DebtTotal> {
  const totalOf = (kind: DebtKind): DebtTotal => {
    const open = debts.filter((d) => d.kind === kind && debtRemaining(d) > 0);
    return {
      remaining: open.reduce((sum, d) => sum + debtRemaining(d), 0),
      open: open.length,
      overdue: open.filter((d) => debtState(d, today) === "LEWAT JATUH TEMPO").length,
    };
  };
  return { receivable: totalOf("receivable"), payable: totalOf("payable"), advance: totalOf("advance") };
}

/** Jatuh tempo terdekat di atas, lalu yang tanpa jatuh tempo, lalu yang sudah selesai. */
export function sortDebts(debts: Debt[]): Debt[] {
  const isDone = (d: Debt) => debtRemaining(d) <= 0;
  return debts.toSorted((a, b) => {
    if (isDone(a) !== isDone(b)) return isDone(a) ? 1 : -1;
    const due = isDone(a) ? 0 : (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");
    return due || b.date.localeCompare(a.date) || b.code.localeCompare(a.code, "id", { numeric: true });
  });
}

/** Hari lewat jatuh tempo. Minus berarti masih ada waktu, null kalau tanpa jatuh tempo atau sudah selesai. */
export function daysLate(debt: Debt, today: string): number | null {
  if (debt.dueDate === null || debtRemaining(debt) <= 0) return null;
  return Math.round((Date.parse(today) - Date.parse(debt.dueDate)) / 86_400_000);
}

/** Sisa tagihan menurut lamanya lewat jatuh tempo. */
export interface DebtAging {
  noDueDate: number;
  notDue: number;
  late30: number;
  lateMore: number;
}

export function debtAging(debts: Debt[], today: string): DebtAging {
  const result: DebtAging = { noDueDate: 0, notDue: 0, late30: 0, lateMore: 0 };
  for (const debt of debts) {
    const remaining = debtRemaining(debt);
    if (remaining <= 0) continue;
    const late = daysLate(debt, today);
    result[late === null ? "noDueDate" : late <= 0 ? "notDue" : late <= 30 ? "late30" : "lateMore"] += remaining;
  }
  return result;
}

export interface DebtPayment {
  transaction: CashTransaction;
  /** Sisa tagihan setelah pembayaran ini. */
  remaining: number;
}

/** Pembayaran dari yang paling lama. Uang awal, misalnya kasbon yang diberikan, tidak ikut. */
export function debtPayments(debt: Debt): DebtPayment[] {
  let remaining = debt.amount;
  return debt.movements
    .filter((t) => t.type === settlementType(debt.kind))
    .toSorted((a, b) => a.date.localeCompare(b.date) || a.code.localeCompare(b.code, "id", { numeric: true }))
    .map((transaction) => ({ transaction, remaining: (remaining -= cashValue(transaction)) }));
}
