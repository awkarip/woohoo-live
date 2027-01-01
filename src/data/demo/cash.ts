/** Kas, kategori, utang piutang, dan pencairan TikTok, di mode contoh. */
import { monthOf, shiftMonth } from "@/domain/calendar";
import { debtProblem, debtRemaining, principalType } from "@/domain/debt";
import { cashValue, canSeeFinance } from "@/domain/finance";
import { investorProblem } from "@/domain/investor";
import { grossValue, splitPayouts } from "@/domain/payout";
import type { CashCategory, CashTransaction, Debt } from "@/domain/types";
import type { CashSource } from "../source";
import type { Viewer } from "../viewer";
import type { DemoAgency } from "./seed";
import { agencyOf, type Failure, isReadOnly, lockedMonth, NOT_FOUND, READ_ONLY, WALLET_INACTIVE } from "./store";

const visibleCategories = (viewer: Viewer): CashCategory[] =>
  agencyOf(viewer).categories.filter((c) => canSeeFinance(viewer.role) || !c.isSensitive);

const PAYOUT_NOT_INCOME: Failure = { ok: false, error: "Pencairan TikTok harus memakai kategori uang masuk." };

/** `cash` bisa diganti untuk memeriksa perubahan sebelum disimpan. */
const withMovements = (debt: DemoAgency["debts"][number], cash: CashTransaction[]): Debt => ({
  ...debt,
  movements: cash.filter((t) => t.debtId === debt.id),
});

export const demoCash: CashSource = {
  async listCashCategories(viewer) {
    return visibleCategories(viewer);
  },

  async saveCategory(viewer, id, input) {
    if (isReadOnly()) return READ_ONLY;
    const { id: agencyId, categories } = agencyOf(viewer);
    if (categories.some((c) => c.id !== id && c.name === input.name)) {
      return { ok: false, error: `${input.name} sudah ada di daftar.` };
    }
    if (!id) {
      categories.push({ ...input, id: `${agencyId}-c${categories.length + 1}` });
      return { ok: true };
    }
    const current = categories.find((c) => c.id === id);
    if (!current) return NOT_FOUND;
    Object.assign(current, input, { type: current.type });
    return { ok: true };
  },

  async listCashByMonth(viewer, month) {
    const allowed = new Set(visibleCategories(viewer).map((c) => c.id));
    return agencyOf(viewer).cash.filter((t) => monthOf(t.date) === month && allowed.has(t.categoryId));
  },

  async saveCash(viewer, id, input, fixType) {
    if (isReadOnly()) return READ_ONLY;
    const agency = agencyOf(viewer);
    const category = visibleCategories(viewer).find((c) => c.id === input.categoryId);
    if (!category) return { ok: false, error: "Pilih kategori dari daftar." };
    const before = agency.cash.find((t) => t.id === id);
    const locked = lockedMonth(agency, input.date, before?.date);
    if (locked) return locked;
    const wallet = agency.wallets.find((w) => w.id === input.walletId);
    if (!wallet || (wallet.status !== "AKTIF" && before?.walletId !== wallet.id)) return WALLET_INACTIVE;
    if (input.payoutAccountId && !agency.accounts.some((a) => a.id === input.payoutAccountId)) return { ok: false, error: "Pilih akun dari daftar." };
    if (!id) {
      const number = agency.cash.length + 1;
      const code = `K${String(number).padStart(4, "0")}`;
      if (input.payoutMonth && category.type !== "income") return PAYOUT_NOT_INCOME;
      const newId = `${agency.id}-k${number}`;
      agency.cash.push({ ...input, id: newId, code, type: category.type, debtId: null, investorId: null, items: [], hasReceipt: false, fromSlip: false });
      return { ok: true, id: newId };
    }
    if (!before || !visibleCategories(viewer).some((c) => c.id === before.categoryId)) return NOT_FOUND;
    // Tipe hanya ikut berubah kalau kategorinya diganti atau sengaja dibetulkan, sama seperti di database.
    const type = before.categoryId === input.categoryId && !fixType ? before.type : category.type;
    if (input.payoutMonth && type !== "income") return PAYOUT_NOT_INCOME;
    const debt = agency.debts.find((d) => d.id === before.debtId);
    const changed = agency.cash.map((t) => (t === before ? { ...before, ...input, type } : t));
    const problem = debt && debtProblem(withMovements(debt, changed));
    if (problem) return { ok: false, error: problem };
    const investorIssue = before.investorId && investorProblem(changed.filter((t) => t.investorId === before.investorId));
    if (investorIssue) return { ok: false, error: investorIssue };
    Object.assign(before, input, { type });
    return { ok: true, id: before.id };
  },

  async addCash(viewer, inputs) {
    const { cash } = agencyOf(viewer);
    const before = cash.length;
    for (const input of inputs) {
      const saved = await demoCash.saveCash(viewer, null, input);
      if (saved.ok) continue;
      cash.length = before;
      return saved;
    }
    return { ok: true };
  },

  async saveCashItems(viewer, cashId, items) {
    if (isReadOnly()) return READ_ONLY;
    const agency = agencyOf(viewer);
    const allowed = new Set(visibleCategories(viewer).map((c) => c.id));
    const cash = agency.cash.find((t) => t.id === cashId && allowed.has(t.categoryId));
    if (!cash) return NOT_FOUND;
    const locked = lockedMonth(agency, cash.date);
    if (locked) return locked;
    cash.items = items;
    return { ok: true };
  },

  async listDebts(viewer, since) {
    if (!canSeeFinance(viewer.role)) return [];
    const { debts, cash } = agencyOf(viewer);
    return debts
      .map((d) => withMovements(d, cash))
      .filter((d) => debtRemaining(d) > 0 || d.date >= since || d.movements.some((t) => t.date >= since));
  },

  async saveDebt(viewer, id, input, disbursement) {
    if (isReadOnly()) return READ_ONLY;
    const agency = agencyOf(viewer);
    if (!id) {
      const number = agency.debts.length + 1;
      const debt = { ...input, id: `${agency.id}-p${number}`, code: `P${String(number).padStart(4, "0")}` };
      if (disbursement) {
        const locked = lockedMonth(agency, input.date);
        if (locked) return locked;
        if (!agency.wallets.some((w) => w.id === disbursement.walletId && w.status === "AKTIF")) return WALLET_INACTIVE;
        const name = agency.hosts.find((h) => h.id === input.hostId)?.name ?? agency.staff.find((s) => s.id === input.staffId)?.name ?? input.party;
        const cashNumber = agency.cash.length + 1;
        agency.cash.push({
          ...disbursement,
          id: `${agency.id}-k${cashNumber}`,
          code: `K${String(cashNumber).padStart(4, "0")}`,
          date: input.date,
          description: `${debt.code} ${name}`,
          type: principalType(input.kind),
          qty: 1,
          amount: input.amount,
          payee: name,
          reference: "",
          note: "",
          debtId: debt.id,
          payoutMonth: null,
          payoutUsd: null,
          payoutKind: null,
          payoutGross: null,
          payoutAccountId: null,
          investorId: null,
          items: [],
          hasReceipt: false,
        fromSlip: false,
        });
      }
      agency.debts.push(debt);
      return { ok: true };
    }
    const current = agency.debts.find((d) => d.id === id);
    if (!current) return NOT_FOUND;
    const principal = agency.cash.filter((t) => t.debtId === id && t.type === principalType(current.kind));
    const next = { ...current, ...input, kind: current.kind };
    const locked = lockedMonth(agency, ...principal.filter((t) => cashValue(t) !== input.amount).map((t) => t.date));
    if (locked) return locked;
    const movements = agency.cash.map((t) => (principal.includes(t) ? { ...t, qty: 1, amount: input.amount } : t));
    const problem = debtProblem(withMovements(next, movements));
    if (problem) return { ok: false, error: problem };
    Object.assign(current, next);
    for (const t of principal) if (cashValue(t) !== input.amount) Object.assign(t, { qty: 1, amount: input.amount });
    return { ok: true };
  },

  async payDebt(viewer, debtId, input) {
    if (isReadOnly()) return READ_ONLY;
    const agency = agencyOf(viewer);
    const locked = lockedMonth(agency, input.date);
    if (locked) return locked;
    const debt = agency.debts.find((d) => d.id === debtId);
    if (!debt || !canSeeFinance(viewer.role)) return NOT_FOUND;
    const category = agency.categories.find((c) => c.id === input.categoryId);
    if (!category) return { ok: false, error: "Pilih kategori dari daftar." };
    if (!agency.wallets.some((w) => w.id === input.walletId && w.status === "AKTIF")) return WALLET_INACTIVE;
    const number = agency.cash.length + 1;
    const code = `K${String(number).padStart(4, "0")}`;
    const payment = { ...input, id: `${agency.id}-k${number}`, code, type: category.type, debtId, investorId: null, items: [], hasReceipt: false, fromSlip: false };
    const problem = debtProblem(withMovements(debt, [...agency.cash, payment]));
    if (problem) return { ok: false, error: problem };
    agency.cash.push(payment);
    return { ok: true };
  },

  async listPayouts(viewer, liveMonth) {
    const allowed = new Set(visibleCategories(viewer).map((c) => c.id));
    return agencyOf(viewer).cash.filter((t) => t.payoutMonth === liveMonth && allowed.has(t.categoryId));
  },

  async listPayoutTotals(viewer, from, to) {
    const { sessions } = agencyOf(viewer);
    const months = Array.from({ length: 120 }, (_, i) => shiftMonth(from, i)).filter((month) => month <= to);
    return Promise.all(
      months.map(async (month) => {
        const paid = splitPayouts(await demoCash.listPayouts(viewer, month)).gifts;
        const live = sessions.filter((s) => monthOf(s.date) === month).flatMap((s) => s.accounts);
        return {
          month,
          liveUsd: live.reduce((sum, a) => sum + a.usd, 0),
          paidUsd: paid.reduce((sum, t) => sum + (t.payoutUsd ?? 0), 0),
          paidAmount: paid.reduce((sum, t) => sum + cashValue(t), 0),
          paidGross: paid.reduce((sum, t) => sum + grossValue(t), 0),
        };
      }),
    );
  },
};
