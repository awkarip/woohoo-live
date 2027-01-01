/** Karyawan, investor, dan foto nota di mode contoh. */
import { canSeeFinance } from "@/domain/finance";
import { investorProblem } from "@/domain/investor";
import { EMPTY_STAFF_PAYSLIP } from "@/domain/staff";
import type { PeopleSource } from "../people-source";
import type { SaveResult } from "../source";
import type { Viewer } from "../viewer";
import { cashNetOf, recordSalary } from "./payroll";
import { agencyOf, isReadOnly, lockedMonth, NOT_FOUND, READ_ONLY, WALLET_INACTIVE } from "./store";

/** Menambah atau mengubah orang di daftar. Nama yang sama ditolak. */
export function savePerson<T extends { id: string; code: string; name: string }>(
  list: T[],
  id: string | null,
  input: Partial<T> & { name: string },
  create: (number: number) => T,
): SaveResult {
  if (isReadOnly()) return READ_ONLY;
  if (list.some((item) => item.id !== id && item.name === input.name)) return { ok: false, error: `${input.name} sudah ada di daftar.` };
  if (!id) {
    list.push(create(list.length + 1));
    return { ok: true };
  }
  const current = list.find((item) => item.id === id);
  if (!current) return NOT_FOUND;
  Object.assign(current, input);
  return { ok: true };
}

function visibleCash(viewer: Viewer, cashId: string) {
  const { cash, categories } = agencyOf(viewer);
  const transaction = cash.find((t) => t.id === cashId);
  const category = categories.find((c) => c.id === transaction?.categoryId);
  return category && (canSeeFinance(viewer.role) || !category.isSensitive) ? transaction : undefined;
}

export const demoPeople: PeopleSource = {
  async listStaff(viewer) {
    return canSeeFinance(viewer.role) ? agencyOf(viewer).staff : [];
  },
  async saveStaff(viewer, id, input) {
    const { id: agencyId, staff } = agencyOf(viewer);
    return savePerson(staff, id, input, (n) => ({ ...input, id: `${agencyId}-kr${n}`, code: `KR${String(n).padStart(2, "0")}` }));
  },
  async listStaffPayslips(viewer, month) {
    if (!canSeeFinance(viewer.role)) return [];
    const { staffPayslips, cash } = agencyOf(viewer);
    return staffPayslips
      .filter((p) => p.month === month)
      .map(({ cashIds, ...slip }) => ({ ...slip, paid: slip.paid && { ...slip.paid, cashNet: cashNetOf(cash, cashIds) } }));
  },
  async saveStaffPayslip(viewer, staffId, month, input) {
    if (isReadOnly()) return READ_ONLY;
    const { staffPayslips } = agencyOf(viewer);
    const slip = staffPayslips.find((p) => p.staffId === staffId && p.month === month);
    if (slip?.paid) return { ok: false, error: "Slip ini sudah dibayar, jadi tidak bisa diubah." };
    if (slip) slip.input = input;
    else staffPayslips.push({ staffId, month, input, paid: null, cashIds: [] });
    return { ok: true };
  },
  async payStaff(viewer, payment) {
    const agency = agencyOf(viewer);
    const { staffId, month, date, position, amounts } = payment;
    let slip = agency.staffPayslips.find((p) => p.staffId === staffId && p.month === month);
    if (slip?.paid) return { ok: false, error: "Slip ini sudah dibayar." };
    const payee = agency.staff.find((s) => s.id === staffId)?.name ?? "";
    const recorded = recordSalary(agency, payment, payee, amounts);
    if ("ok" in recorded) return recorded;
    if (!slip) {
      slip = { staffId, month, input: EMPTY_STAFF_PAYSLIP, paid: null, cashIds: [] };
      agency.staffPayslips.push(slip);
    }
    slip.cashIds = recorded.cashIds;
    slip.paid = { date, position, amounts, cashNet: amounts.net };
    return { ok: true };
  },
  async listInvestors(viewer) {
    if (!canSeeFinance(viewer.role)) return [];
    const { investors, cash } = agencyOf(viewer);
    return investors.map((i) => ({ ...i, movements: cash.filter((t) => t.investorId === i.id) }));
  },
  async saveInvestor(viewer, id, input) {
    const { id: agencyId, investors } = agencyOf(viewer);
    return savePerson(investors, id, input, (n) => ({ ...input, id: `${agencyId}-iv${n}`, code: `IV${String(n).padStart(2, "0")}` }));
  },
  async addInvestorCash(viewer, investorId, input) {
    if (isReadOnly()) return READ_ONLY;
    const agency = agencyOf(viewer);
    const locked = lockedMonth(agency, input.date);
    if (locked) return locked;
    const category = agency.categories.find((c) => c.id === input.categoryId);
    if (!category || !canSeeFinance(viewer.role)) return NOT_FOUND;
    if (!agency.wallets.some((w) => w.id === input.walletId && w.status === "AKTIF")) return WALLET_INACTIVE;
    const number = agency.cash.length + 1;
    const code = `K${String(number).padStart(4, "0")}`;
    const movement = { ...input, id: `${agency.id}-k${number}`, code, type: category.type, debtId: null, investorId, items: [], hasReceipt: false, fromSlip: false };
    const problem = investorProblem([...agency.cash.filter((t) => t.investorId === investorId), movement]);
    if (problem) return { ok: false, error: problem };
    agency.cash.push(movement);
    return { ok: true };
  },
  async getReceipt(viewer, cashId) {
    return visibleCash(viewer, cashId) ? (agencyOf(viewer).receipts.get(cashId) ?? null) : null;
  },
  async saveReceipt(viewer, cashId, photo) {
    if (isReadOnly()) return READ_ONLY;
    const agency = agencyOf(viewer);
    const transaction = visibleCash(viewer, cashId);
    if (!transaction) return NOT_FOUND;
    const locked = lockedMonth(agency, transaction.date);
    if (locked) return locked;
    agency.receipts.set(cashId, photo);
    transaction.hasReceipt = true;
    return { ok: true };
  },
};
