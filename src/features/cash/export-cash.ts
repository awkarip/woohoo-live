import type { NextRequest } from "next/server";
import * as queries from "@/data/queries";
import { requireAccess } from "@/data/viewer";
import { canSeeFinance } from "@/domain/finance";
import { buildExcel, excelResponse } from "@/lib/excel";
import { readMonth } from "@/lib/search-params";
import { cashSheet, itemsSheet } from "./lib/cash-sheet";

export async function exportCash(request: NextRequest): Promise<Response> {
  const viewer = await requireAccess("cash");
  const month = readMonth(Object.fromEntries(request.nextUrl.searchParams), await queries.getLatestMonth(viewer));
  const [transactions, categories, wallets, accounts] = await Promise.all([
    queries.listCashByMonth(viewer, month),
    queries.listCashCategories(viewer),
    queries.listWallets(viewer),
    queries.listAccounts(viewer),
  ]);
  const sheet = cashSheet(transactions, categories, wallets, accounts, canSeeFinance(viewer.role));
  return excelResponse(await buildExcel(transactions.some((t) => t.items.length > 0) ? [sheet, itemsSheet(transactions, categories)] : [sheet]), `kas-${month}.xlsx`);
}
