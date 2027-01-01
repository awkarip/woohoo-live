/** Uang keluar menurut keperluannya. Kelompoknya dari pengaturan kategori, bukan dari namanya. */
import type { RankedCash } from "./cash-insight";
import { cashValue } from "./finance";
import type { CashCategory, CashTransaction } from "./types";

/** office = biaya kantor, salary = biaya yang hanya dilihat owner, outside = tidak dihitung di laba rugi. */
export const EXPENSE_GROUPS = ["office", "salary", "outside"] as const;
export type ExpenseGroup = (typeof EXPENSE_GROUPS)[number];

export const expenseGroup = ({ inProfitLoss, isSensitive }: Pick<CashCategory, "inProfitLoss" | "isSensitive">): ExpenseGroup =>
  !inProfitLoss ? "outside" : isSensitive ? "salary" : "office";

export const nameKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

/** Uang keluar per penerima. Huruf besar dan spasi dianggap sama. Yang belum diisi punya kunci kosong dan selalu di bawah. */
export function rankPayees(cash: CashTransaction[], previous: CashTransaction[], limit: number): RankedCash[] {
  const totals = (list: CashTransaction[]) => {
    const found = new Map<string, { name: string; total: number }>();
    for (const t of list) {
      if (t.type !== "expense") continue;
      const key = nameKey(t.payee);
      const before = found.get(key);
      found.set(key, { name: before?.name ?? t.payee.trim(), total: (before?.total ?? 0) + cashValue(t) });
    }
    return found;
  };
  const before = totals(previous);
  return [...totals(cash)]
    .map(([key, { name, total }]): RankedCash => ({ key, name: name || "Penerima belum diisi", current: total, previous: before.get(key)?.total ?? 0 }))
    .toSorted((a, b) => Number(a.key === "") - Number(b.key === "") || b.current - a.current || a.name.localeCompare(b.name, "id"))
    .filter((row, i) => i < limit || row.key === "");
}
