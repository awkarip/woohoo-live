import * as queries from "@/data/queries";
import type { Viewer } from "@/data/viewer";
import { shiftMonth } from "@/domain/calendar";
import { monthlyResults, trimEmptyMonths } from "@/domain/finance-report";
import { totalBalance } from "@/domain/wallet";
import type { FinanceData } from "./load-finance";

/** Enam bulan sampai bulan yang dipilih, yang kasnya sudah ada di `data`. */
export async function loadHistory(viewer: Viewer, data: Pick<FinanceData, "month" | "cash" | "categories" | "end">) {
  const { month, cash, categories, end } = data;
  const older = [-5, -4, -3, -2, -1].map((step) => shiftMonth(month, step));
  const [first, ...lists] = await Promise.all([queries.getFirstBalance(viewer), ...older.map((m) => queries.listCashByMonth(viewer, m))]);
  const months = trimEmptyMonths([...older.map((m, i) => ({ month: m, cash: lists[i] ?? [] })), { month, cash }]);
  return { months, results: monthlyResults(months, categories, end.size === 0 ? null : totalBalance(end), first?.month ?? null) };
}

export type HistoryData = Awaited<ReturnType<typeof loadHistory>>;
