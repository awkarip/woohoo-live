import { monthOf, todayInJakarta } from "@/domain/calendar";
import { closeProblem, closeWarnings, reopenProblem } from "@/domain/closing";
import { countUnpaidPartners } from "@/domain/creator";
import { missingReceipts } from "@/domain/finance-report";
import { buildStaffPayroll, countUnpaidStaff } from "@/domain/staff";
import { formatMonth } from "@/lib/format";
import { loadPartners } from "./load-partners";
import * as queries from "./queries";
import type { Viewer } from "./viewer";

/** Keadaan tutup buku satu bulan. Dipakai halaman dan Server Action, supaya peringatannya pasti sama. */
export async function loadClosingCheck(viewer: Viewer, month: string) {
  const [closings, opening, sessions, rate, rules, payslips, staff, staffPayslips, partners, reports, cash] = await Promise.all([
    queries.listClosings(viewer),
    queries.getFirstBalance(viewer),
    queries.listSessionsByMonth(viewer, month),
    queries.getRate(viewer, month),
    queries.getPayrollRules(viewer),
    queries.listPayslips(viewer, month),
    queries.listStaff(viewer),
    queries.listStaffPayslips(viewer, month),
    loadPartners(viewer, month),
    queries.listPendingReports(viewer),
    queries.listCashByMonth(viewer, month),
  ]);
  const paidHostIds = rules && payslips.filter((p) => p.paid).map((p) => p.hostId);
  const unpaidStaff = countUnpaidStaff(buildStaffPayroll(staff, staffPayslips, []));
  return {
    month,
    closings,
    sessions,
    closing: closings.find((c) => c.month === month) ?? null,
    closeProblem: closeProblem({ month, thisMonth: monthOf(todayInJakarta()), firstMonth: opening?.month ?? null, closings }, formatMonth),
    reopenProblem: reopenProblem(month, closings),
    warnings: closeWarnings({ sessions, hasRate: rate !== null, paidHostIds, unpaidStaff, pendingReports: reports.filter((r) => monthOf(r.date) === month).length, unpaidPartners: countUnpaidPartners(partners.creators, partners.agents), missingReceipts: missingReceipts(cash).count }),
  };
}

export type ClosingCheck = Awaited<ReturnType<typeof loadClosingCheck>>;
