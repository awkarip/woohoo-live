import { shiftMonth } from "@/domain/calendar";
import { typedSalaries } from "@/domain/payroll";
import * as queries from "./queries";
import type { Viewer } from "./viewer";

/** Uang gaji satu bulan yang diketik langsung di Kas, tanpa lewat slip. */
export async function loadTypedSalaries(viewer: Viewer, month: string) {
  const [cash, nextCash, categories] = await Promise.all([
    queries.listCashByMonth(viewer, month),
    queries.listCashByMonth(viewer, shiftMonth(month, 1)),
    queries.listCashCategories(viewer),
  ]);
  return typedSalaries(month, [...cash, ...nextCash], categories);
}
