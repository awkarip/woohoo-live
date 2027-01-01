import type { NextRequest } from "next/server";
import * as queries from "@/data/queries";
import { getViewer, type Viewer } from "@/data/viewer";
import { canSeeFinance } from "@/domain/finance";
import { buildExcel, excelResponse } from "@/lib/excel";
import { backupSheets } from "./lib/backup-sheets";

const loadMonth = async (viewer: Viewer, month: string) => {
  const [sessions, cash, transfers, payslips, staffPayslips] = await Promise.all([
    queries.listSessionsByMonth(viewer, month),
    queries.listCashByMonth(viewer, month),
    queries.listTransfersByMonth(viewer, month),
    queries.listPayslips(viewer, month),
    queries.listStaffPayslips(viewer, month),
  ]);
  return { sessions, cash, transfers, payslips, staffPayslips };
};

/** Semua data satu tahun dalam satu file. Dibatasi setahun supaya tidak mengambil seluruh tabel. */
export async function exportBackup(request: NextRequest): Promise<Response> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return new Response("Hanya untuk owner.", { status: 403 });
  const year = request.nextUrl.searchParams.get("year") ?? "";
  if (!/^20\d\d$/.test(year)) return new Response("Tahunnya tidak dikenal.", { status: 400 });
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);
  const [hosts, accounts, staff, categories, wallets, rates, debts, schedules, parts] = await Promise.all([
    queries.listHosts(viewer),
    queries.listAccounts(viewer),
    queries.listStaff(viewer),
    queries.listCashCategories(viewer),
    queries.listWallets(viewer),
    queries.listRates(viewer),
    queries.listDebts(viewer, `${year}-01-01`),
    queries.listSchedules(viewer, `${year}-01-01`, `${year}-12-31`),
    Promise.all(months.map((month) => loadMonth(viewer, month))),
  ]);
  const byDate = (a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date);
  const sheets = backupSheets({
    hosts, accounts, staff, categories, wallets, rates, debts,
    schedules: schedules.toSorted(byDate),
    sessions: parts.flatMap((p) => p.sessions).toSorted(byDate),
    cash: parts.flatMap((p) => p.cash).toSorted(byDate),
    transfers: parts.flatMap((p) => p.transfers).toSorted(byDate),
    payslips: parts.flatMap((p) => p.payslips),
    staffPayslips: parts.flatMap((p) => p.staffPayslips),
  });
  return excelResponse(await buildExcel(sheets), `cadangan-${year}.xlsx`);
}
