/** Tutup buku dan verifikasi sesi di mode contoh. */
import { monthOf, shiftMonth, todayInJakarta } from "@/domain/calendar";
import { closeProblem, reopenProblem } from "@/domain/closing";
import { canSeeFinance, openingBalanceFor } from "@/domain/finance";
import { buildProfitLoss } from "@/domain/profit-loss";
import { formatMonth } from "@/lib/format";
import type { ClosingSource } from "../closing-source";
import type { SaveResult } from "../source";
import { agencyOf, isReadOnly, lockedMonth, READ_ONLY } from "./store";

const OWNER_ONLY: SaveResult = { ok: false, error: "Hanya owner yang bisa mengubah ini." };

export const demoClosing: ClosingSource = {
  async listClosings(viewer) {
    if (!canSeeFinance(viewer.role)) return [];
    return agencyOf(viewer).closings.toSorted((a, b) => b.month.localeCompare(a.month));
  },
  async isMonthClosed(viewer, month) {
    return agencyOf(viewer).closings.some((c) => c.month === month);
  },
  async closeMonth(viewer, month) {
    if (isReadOnly()) return READ_ONLY;
    if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
    const { closings, opening, cash, categories } = agencyOf(viewer);
    const problem = closeProblem({ month, thisMonth: monthOf(todayInJakarta()), firstMonth: opening.month, closings }, formatMonth);
    if (problem) return { ok: false, error: problem };
    closings.push({
      month,
      closedAt: new Date().toISOString(),
      balance: openingBalanceFor(shiftMonth(month, 1), opening, cash),
      profit: buildProfitLoss(cash.filter((t) => monthOf(t.date) === month), [], categories).profit.current,
    });
    return { ok: true };
  },
  async reopenMonth(viewer, month) {
    if (isReadOnly()) return READ_ONLY;
    if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
    const agency = agencyOf(viewer);
    const problem = reopenProblem(month, agency.closings);
    if (problem) return { ok: false, error: problem };
    agency.closings = agency.closings.filter((c) => c.month !== month);
    return { ok: true };
  },
  async reviewSessions(viewer, sessionIds, review) {
    if (isReadOnly()) return READ_ONLY;
    if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
    const agency = agencyOf(viewer);
    const sessions = agency.sessions.filter((s) => sessionIds.includes(s.id));
    const locked = lockedMonth(agency, ...sessions.map((s) => s.date));
    if (locked) return locked;
    for (const session of sessions) session.review = review;
    return { ok: true };
  },
};
