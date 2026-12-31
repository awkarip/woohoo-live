import type { NextRequest } from "next/server";
import * as queries from "@/data/queries";
import { getViewer } from "@/data/viewer";
import { canSeeFinance } from "@/domain/finance";
import { buildExcel, excelResponse } from "@/lib/excel";
import { readMonth } from "@/lib/search-params";
import { cashSheet } from "./lib/cash-sheet";

export async function exportCash(request: NextRequest): Promise<Response> {
  const viewer = await getViewer();
  const month = readMonth(Object.fromEntries(request.nextUrl.searchParams), await queries.getLatestMonth(viewer));
  const [transactions, categories] = await Promise.all([
    queries.listCashByMonth(viewer, month),
    queries.listCashCategories(viewer),
  ]);
  const sheet = cashSheet(transactions, categories, canSeeFinance(viewer.role));
  return excelResponse(await buildExcel([sheet]), `kas-${month}.xlsx`);
}
