import * as queries from "@/data/queries";
import type { Viewer } from "@/data/viewer";
import { monthOf, todayInJakarta } from "@/domain/calendar";
import { buildPayroll } from "@/domain/payroll";
import { buildStaffPayroll } from "@/domain/staff";

/** Gaji semua host di satu bulan. `rows` kosong kalau aturannya belum diisi. */
export async function loadPayroll(viewer: Viewer, month: string) {
  const [rules, hosts, sessions, payslips, debts] = await Promise.all([
    queries.getPayrollRules(viewer),
    queries.listHosts(viewer),
    queries.listSessionsByMonth(viewer, month),
    queries.listPayslips(viewer, month),
    queries.listDebts(viewer, "9999-12-31"),
  ]);
  const thisMonth = monthOf(todayInJakarta());
  return { month, rules, sessions, rows: rules ? buildPayroll({ month, thisMonth, hosts, sessions, payslips, debts, rules }) : [] };
}

/** Gaji karyawan di satu bulan. `inactive` adalah karyawan nonaktif yang tidak punya slip di bulan itu. */
export async function loadStaffPayroll(viewer: Viewer, month: string) {
  const [staff, payslips, debts] = await Promise.all([
    queries.listStaff(viewer),
    queries.listStaffPayslips(viewer, month),
    queries.listDebts(viewer, "9999-12-31"),
  ]);
  const rows = buildStaffPayroll(staff, payslips, debts);
  return { rows, inactive: staff.filter((s) => !rows.some((r) => r.staff.id === s.id)) };
}
