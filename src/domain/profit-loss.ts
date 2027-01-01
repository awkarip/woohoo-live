/** Laba rugi dari uang yang benar-benar masuk dan keluar, bukan dari perkiraan omzet. */
import { cashValue } from "./finance";
import type { CashCategory, CashTransaction, CashType } from "./types";

export interface ProfitLine {
  key: string;
  name: string;
  current: number;
  previous: number;
}

export interface ProfitGroup {
  name: string;
  lines: ProfitLine[];
  current: number;
  previous: number;
}

export interface ProfitSection {
  groups: ProfitGroup[];
  current: number;
  previous: number;
}

export interface ProfitLoss {
  income: ProfitSection;
  expense: ProfitSection;
  profit: { current: number; previous: number };
  /** Laba dibagi pendapatan, dalam persen. null kalau tidak ada pendapatan. */
  margin: { current: number | null; previous: number | null };
  /** Modal, pengambilan owner, dan lainnya yang bukan hasil usaha. Masuk positif, keluar negatif. */
  excluded: ProfitLine[];
}

export const NO_GROUP = "Lain-lain";

const sumOf = <T extends { current: number; previous: number }>(items: T[]) => ({
  current: items.reduce((sum, item) => sum + item.current, 0),
  previous: items.reduce((sum, item) => sum + item.previous, 0),
});

const byLargest = (a: ProfitLine | ProfitGroup, b: ProfitLine | ProfitGroup) =>
  b.current - a.current || b.previous - a.previous || a.name.localeCompare(b.name, "id");

export function buildProfitLoss(current: CashTransaction[], previous: CashTransaction[], categories: CashCategory[]): ProfitLoss {
  const amounts = (cash: CashTransaction[], categoryId: string, type: CashType) =>
    cash.reduce((sum, t) => (t.categoryId === categoryId && t.type === type ? sum + cashValue(t) : sum), 0);

  // Tipe diambil dari transaksi, karena data lama bisa berbeda dari tipe kategorinya.
  const linesOf = (type: CashType, inProfitLoss: boolean) =>
    categories
      .filter((c) => c.inProfitLoss === inProfitLoss)
      .map((c) => ({
        key: `${type}-${c.id}`,
        name: c.name,
        group: c.groupName || NO_GROUP,
        current: amounts(current, c.id, type),
        previous: amounts(previous, c.id, type),
      }))
      .filter((line) => line.current !== 0 || line.previous !== 0);

  const section = (type: CashType): ProfitSection => {
    const groups = [...Map.groupBy(linesOf(type, true), (line) => line.group)].map(([name, members]): ProfitGroup => {
      const lines = members.map((m): ProfitLine => ({ key: m.key, name: m.name, current: m.current, previous: m.previous }));
      return { name, lines: lines.sort(byLargest), ...sumOf(lines) };
    });
    return { groups: groups.sort(byLargest), ...sumOf(groups) };
  };

  const income = section("income");
  const expense = section("expense");
  const profit = { current: income.current - expense.current, previous: income.previous - expense.previous };
  const marginOf = (period: "current" | "previous") =>
    income[period] === 0 ? null : (profit[period] / income[period]) * 100;
  const signed = (type: CashType, sign: 1 | -1) =>
    linesOf(type, false).map((line): ProfitLine => ({
      key: line.key,
      name: line.name,
      current: sign * line.current,
      previous: sign * line.previous,
    }));

  return {
    income,
    expense,
    profit,
    margin: { current: marginOf("current"), previous: marginOf("previous") },
    excluded: [...signed("income", 1), ...signed("expense", -1)],
  };
}

/** Perubahan dalam persen dari bulan sebelumnya. null kalau tidak bisa dibandingkan. */
export const changePercent = (current: number, previous: number): number | null =>
  previous === 0 ? null : ((current - previous) / Math.abs(previous)) * 100;
