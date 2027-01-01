/** Aturan dan slip gaji palsu untuk mode contoh. */
import { cashValue, canSeeFinance } from "@/domain/finance";
import { EMPTY_PAYSLIP } from "@/domain/payroll";
import type { CashTransaction } from "@/domain/types";
import type { PayrollSource, SalaryCash } from "../payroll-source";
import type { SaveResult } from "../source";
import type { DemoAgency } from "./seed";
import { agencyOf, isReadOnly, lockedMonth, READ_ONLY, WALLET_INACTIVE } from "./store";

/** Uang keluar dikurangi pelunasan kasbon, dari kas yang dibuat saat slip dibayar. */
export const cashNetOf = (cash: CashTransaction[], cashIds: string[]): number =>
  cash.filter((t) => cashIds.includes(t.id)).reduce((sum, t) => sum + (t.type === "expense" ? 1 : -1) * cashValue(t), 0);

/** Mencatat kas gaji dan pelunasan kasbonnya. Dipakai host dan karyawan. */
export function recordSalary(
  agency: DemoAgency,
  salary: SalaryCash,
  payee: string,
  amounts: { net: number; advance: number },
): { cashIds: string[] } | SaveResult {
  if (isReadOnly()) return READ_ONLY;
  const { date, walletId, description, categoryId, repayCategoryId, repayments } = salary;
  const locked = lockedMonth(agency, date);
  if (locked) return locked;
  if (!agency.wallets.some((w) => w.id === walletId && w.status === "AKTIF")) return WALLET_INACTIVE;
  const add = (values: Pick<CashTransaction, "description" | "categoryId" | "type" | "amount" | "debtId">) => {
    const number = agency.cash.length + 1;
    const id = `${agency.id}-k${number}`;
    const code = `K${String(number).padStart(4, "0")}`;
    const empty = { qty: 1, reference: "", note: "", payoutMonth: null, payoutUsd: null, payoutKind: null, payoutGross: null, payoutAccountId: null, investorId: null, items: [], hasReceipt: false, fromSlip: true };
    agency.cash.push({ ...empty, ...values, id, code, date, walletId, payee });
    return id;
  };
  return {
    cashIds: [
      add({ description, categoryId, type: "expense", amount: amounts.net + amounts.advance, debtId: null }),
      ...repayments.map((r) =>
        add({ description: `Potong kasbon, ${description}`, categoryId: repayCategoryId ?? "", type: "income", amount: r.amount, debtId: r.debtId }),
      ),
    ],
  };
}

export const demoPayroll: PayrollSource = {
  async getPayrollRules(viewer) {
    return canSeeFinance(viewer.role) ? agencyOf(viewer).payrollRules : null;
  },
  async savePayrollRules(viewer, rules) {
    if (isReadOnly()) return READ_ONLY;
    agencyOf(viewer).payrollRules = rules;
    return { ok: true };
  },
  async listPayslips(viewer, month) {
    if (!canSeeFinance(viewer.role)) return [];
    const { payslips, cash } = agencyOf(viewer);
    return payslips
      .filter((p) => p.month === month)
      .map(({ cashIds, ...slip }) => ({ ...slip, paid: slip.paid && { ...slip.paid, cashNet: cashNetOf(cash, cashIds) } }));
  },
  async savePayslip(viewer, hostId, month, input) {
    if (isReadOnly()) return READ_ONLY;
    const { payslips } = agencyOf(viewer);
    const slip = payslips.find((p) => p.hostId === hostId && p.month === month);
    if (slip?.paid) return { ok: false, error: "Slip ini sudah dibayar, jadi tidak bisa diubah." };
    if (slip) slip.input = input;
    else payslips.push({ hostId, month, input, paid: null, cashIds: [] });
    return { ok: true };
  },
  async payPayslip(viewer, payment) {
    const agency = agencyOf(viewer);
    const { hostId, month, date, hostType, amounts } = payment;
    let slip = agency.payslips.find((p) => p.hostId === hostId && p.month === month);
    if (slip?.paid) return { ok: false, error: "Slip ini sudah dibayar." };
    const payee = agency.hosts.find((h) => h.id === hostId)?.name ?? "";
    const recorded = recordSalary(agency, payment, payee, amounts);
    if ("ok" in recorded) return recorded;
    if (!slip) {
      slip = { hostId, month, input: EMPTY_PAYSLIP, paid: null, cashIds: [] };
      agency.payslips.push(slip);
    }
    slip.cashIds = recorded.cashIds;
    slip.paid = { date, hostType, amounts, cashNet: amounts.net };
    return { ok: true };
  },
};
