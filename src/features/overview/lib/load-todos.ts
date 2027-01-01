import { loadTypedSalaries } from "@/data/load-typed-salaries";
import * as queries from "@/data/queries";
import type { Viewer } from "@/data/viewer";
import { monthOf, shiftMonth } from "@/domain/calendar";
import { debtTotals } from "@/domain/debt";
import { canSeeFinance, cashValue } from "@/domain/finance";
import { groupIncomplete, type Overview } from "@/domain/overview";
import { buildStaffPayroll, countUnpaidStaff } from "@/domain/staff";
import { formatPeriod } from "@/lib/compare";
import { formatDay, formatMonth, formatRupiah } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";

export interface Todo {
  title: string;
  note: string;
  /** Jumlah orang, data, atau rupiah. */
  value: string;
  href: string;
  /** Rincian per masalah, dengan tanggal yang harus dibuka satu per satu. */
  groups?: { title: string; links: { label: string; href: string }[] }[];
}

/** Gaji dan kasbon. Hanya untuk owner. */
async function moneyTodos(viewer: Viewer, lastMonth: string, today: string): Promise<(Todo | false)[]> {
  // Gaji bulan berjalan belum waktunya dibayar.
  const month = lastMonth < monthOf(today) ? lastMonth : shiftMonth(monthOf(today), -1);
  const [typed, rules, sessions, payslips, staff, staffPayslips, debts] = await Promise.all([
    loadTypedSalaries(viewer, month),
    queries.getPayrollRules(viewer),
    queries.listSessionsByMonth(viewer, month),
    queries.listPayslips(viewer, month),
    queries.listStaff(viewer),
    queries.listStaffPayslips(viewer, month),
    queries.listDebts(viewer, today),
  ]);
  const paid = new Set(payslips.filter((p) => p.paid).map((p) => p.hostId));
  const unpaidHosts = rules ? new Set(sessions.map((s) => s.hostId).filter((id) => !paid.has(id))).size : 0;
  const unpaidStaff = countUnpaidStaff(buildStaffPayroll(staff, staffPayslips, []));
  const { advance } = debtTotals(debts, today);
  const unpaid = [unpaidHosts > 0 && `${unpaidHosts} host`, unpaidStaff > 0 && `${unpaidStaff} karyawan`].filter(Boolean).join(" dan ");
  const isTyped = typed.length > 0 && unpaid !== "";
  return [
    // Uangnya sudah keluar, jadi jangan disebut belum dibayar.
    isTyped && {
      title: "Gaji di Kas belum cocok dengan slip",
      note: `${formatMonth(month)}, slip ${unpaid}`,
      value: formatRupiah(typed.reduce((sum, t) => sum + cashValue(t), 0)),
      href: hrefWith(ROUTES.payroll, { month }),
    },
    !isTyped && unpaidHosts > 0 && { title: "Gaji host belum tercatat dibayar", note: formatMonth(month), value: `${unpaidHosts} host`, href: hrefWith(ROUTES.payroll, { month }) },
    !isTyped && unpaidStaff > 0 && { title: "Gaji karyawan belum tercatat dibayar", note: formatMonth(month), value: `${unpaidStaff} orang`, href: hrefWith(ROUTES.payroll, { tab: "staff", month }) },
    advance.remaining > 0 && {
      title: "Kasbon belum lunas",
      note: advance.overdue > 0 ? `${advance.overdue} lewat jatuh tempo` : "",
      value: formatRupiah(advance.remaining),
      href: hrefWith(ROUTES.financeDebts, { month: lastMonth }),
    },
  ];
}

/** Semua yang menunggu dikerjakan, satu baris per jenis. */
export async function loadTodos(viewer: Viewer, { period, sessions }: Overview, today: string): Promise<Todo[]> {
  const [reports, money] = await Promise.all([queries.listPendingReports(viewer), canSeeFinance(viewer.role) ? moneyTodos(viewer, monthOf(period.to), today) : []]);
  const oldest = reports.map((r) => r.date).toSorted()[0];
  const incomplete = groupIncomplete(sessions);
  const dayHref = (date: string) => hrefWith(ROUTES.sessions, { date });
  return [
    oldest !== undefined && { title: "Laporan host belum dicek", note: `paling lama ${formatDay(oldest)}`, value: `${reports.length} laporan`, href: dayHref(oldest) },
    incomplete.length > 0 && {
      title: "Data live belum lengkap",
      note: formatPeriod(period),
      value: `${incomplete.reduce((sum, g) => sum + g.count, 0)} data`,
      href: dayHref(incomplete[0]?.dates[0]?.date ?? period.to),
      groups: incomplete.map(({ reason, count, dates }) => ({
        title: `${reason} (${count})`,
        links: dates.map((d) => ({ label: d.count > 1 ? `${formatDay(d.date)} (${d.count})` : formatDay(d.date), href: dayHref(d.date) })),
      })),
    },
    ...money,
  ].filter((todo) => todo !== false);
}
