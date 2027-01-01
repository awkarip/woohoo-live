import type { NextRequest } from "next/server";
import { loadPartners } from "@/data/load-partners";
import * as queries from "@/data/queries";
import { getViewer } from "@/data/viewer";
import { canSeeFinance } from "@/domain/finance";
import { buildExcel, excelResponse } from "@/lib/excel";
import { readMonth } from "@/lib/search-params";
import { loadPayroll, loadStaffPayroll } from "./lib/load-payroll";
import { agentSheet, creatorSheet } from "./lib/partner-sheet";
import { payrollSheet, staffSheet } from "./lib/payroll-sheet";

export async function exportPayroll(request: NextRequest): Promise<Response> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return new Response("Hanya untuk owner.", { status: 403 });
  const month = readMonth(Object.fromEntries(request.nextUrl.searchParams), await queries.getLatestMonth(viewer));
  const [hosts, staff, partners] = await Promise.all([loadPayroll(viewer, month), loadStaffPayroll(viewer, month), loadPartners(viewer, month)]);
  return excelResponse(await buildExcel([payrollSheet(hosts.rows), staffSheet(staff.rows), creatorSheet(partners.creators), agentSheet(partners.agents)]), `gaji-${month}.xlsx`);
}
