import * as queries from "@/data/queries";
import type { Viewer } from "@/data/viewer";
import { monthOf, todayInJakarta } from "@/domain/calendar";
import { buildHostResults } from "@/domain/host-result";
import { buildPayroll } from "@/domain/payroll";

/** Omzet dan gaji tiap host di satu bulan. Per bulan, karena gajinya juga dihitung per bulan. */
export async function loadHostResults(viewer: Viewer, month: string) {
  const [hosts, sessions, rules, payslips, debts, rate] = await Promise.all([
    queries.listHosts(viewer),
    queries.listSessionsByMonth(viewer, month),
    queries.getPayrollRules(viewer),
    queries.listPayslips(viewer, month),
    queries.listDebts(viewer, "9999-12-31"),
    queries.getRate(viewer, month),
  ]);
  const payroll = rules && buildPayroll({ month, thisMonth: monthOf(todayInJakarta()), hosts, sessions, payslips, debts, rules });
  return { hasRate: rate !== null, hasRules: rules !== null, rows: buildHostResults(hosts, sessions, payroll, rate) };
}

export type HostResultData = Awaited<ReturnType<typeof loadHostResults>>;
