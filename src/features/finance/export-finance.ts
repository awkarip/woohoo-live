import type { NextRequest } from "next/server";
import * as queries from "@/data/queries";
import { getViewer } from "@/data/viewer";
import { todayInJakarta } from "@/domain/calendar";
import { canSeeFinance } from "@/domain/finance";
import { buildExcel, excelResponse } from "@/lib/excel";
import { readMonth } from "@/lib/search-params";
import { financeSheets } from "./lib/finance-sheets";
import { loadFinance } from "./lib/load-finance";
import { loadHostResults } from "./lib/load-hosts";
import { loadDebts, loadPayouts } from "./lib/load-obligations";
import { loadSummary } from "./lib/load-summary";
import { readPeriod } from "@/lib/period-links";
import { breakdownSheet, hostSheet } from "./lib/report-sheets";
import { accountPayoutSheet, debtSheet, investorSheet, payoutSheet } from "./lib/obligation-sheets";

export async function exportFinance(request: NextRequest): Promise<Response> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return new Response("Hanya untuk owner.", { status: 403 });
  const month = readMonth(Object.fromEntries(request.nextUrl.searchParams), await queries.getLatestMonth(viewer));
  const today = todayInJakarta();
  const [data, payouts, debts, investors, summary, hosts] = await Promise.all([
    loadFinance(viewer, month),
    loadPayouts(viewer, month),
    loadDebts(viewer, month),
    queries.listInvestors(viewer),
    loadSummary(viewer, readPeriod({ month }, month, today), today),
    loadHostResults(viewer, month),
  ]);
  const [profit, ...books] = financeSheets(data);
  const reports = [breakdownSheet("income", summary), breakdownSheet("expense", summary), hostSheet(hosts)];
  const sheets = [...(profit ? [profit] : []), ...reports, ...books, payoutSheet(payouts), accountPayoutSheet(payouts), debtSheet(debts), investorSheet(investors)];
  return excelResponse(await buildExcel(sheets), `keuangan-${month}.xlsx`);
}
