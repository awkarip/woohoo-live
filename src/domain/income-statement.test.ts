import { expect, it } from "vitest";
import { incomeStatement } from "./income-statement";
import { buildProfitLoss } from "./profit-loss";
import { cash } from "./test-helpers";
import type { CashCategory } from "./types";

const category = (id: string, changes: Partial<CashCategory> = {}): CashCategory => ({ id, name: id, type: "expense", groupName: "", isSensitive: false, inProfitLoss: true, ...changes });
const categories = [
  category("koin", { type: "income", groupName: "Live" }),
  category("brand", { type: "income" }),
  category("gaji", { isSensitive: true, groupName: "Gaji" }),
  category("listrik", { groupName: "Operasional" }),
  category("prive", { inProfitLoss: false, isSensitive: true }),
];
const spend = (categoryId: string, amount: number) => cash({ categoryId, type: "expense", amount });
const build = (now: ReturnType<typeof cash>[], before: ReturnType<typeof cash>[] = []) => incomeStatement(buildProfitLoss(now, before, categories), now, before, categories);

it("menurun dari pendapatan kotor sampai laba, dan labanya sama dengan laba rugi biasa", () => {
  const now = [cash({ categoryId: "koin", amount: 900, payoutGross: 1000 }), cash({ categoryId: "brand", amount: 300 }), spend("gaji", 500), spend("listrik", 100), spend("prive", 70)];
  const before = [cash({ categoryId: "koin", amount: 400 }), spend("gaji", 100)];
  const s = build(now, before);
  expect(s.gross.map((l) => [l.name, l.current])).toEqual([["koin", 1000], ["brand", 300]]);
  expect([s.deduction, s.netIncome, s.salaryTotal, s.afterSalary, s.officeTotal].map((a) => a.current)).toEqual([100, 1200, 500, 700, 100]);
  expect(s.profit).toEqual({ current: 600, previous: 300 });
  expect(s.profit).toEqual(buildProfitLoss(now, before, categories).profit);
  expect(s.office.map((g) => g.name)).toEqual(["Operasional"]);
});

it("tanpa kas semuanya nol", () => {
  expect(build([])).toMatchObject({ gross: [], salary: [], office: [], deduction: { current: 0 }, profit: { current: 0, previous: 0 } });
});
