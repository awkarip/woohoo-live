import { describe, expect, it } from "vitest";
import { buildProfitLoss, changePercent } from "./profit-loss";
import { cash } from "./test-helpers";
import type { CashCategory } from "./types";

const category = (id: string, changes: Partial<CashCategory> = {}): CashCategory => ({
  id, name: id, type: "expense", groupName: "", isSensitive: false, inProfitLoss: true, ...changes,
});
const categories = [
  category("koin", { type: "income", groupName: "Live" }),
  category("listrik", { groupName: "Operasional" }),
  category("sewa", { groupName: "Operasional" }),
  category("gaji"),
  category("modal", { type: "income", inProfitLoss: false }),
  category("prive", { inProfitLoss: false }),
];
const spend = (categoryId: string, amount: number) => cash({ categoryId, type: "expense", amount });

describe("laba rugi", () => {
  const current = [
    cash({ categoryId: "koin", amount: 1000 }),
    spend("listrik", 100),
    cash({ categoryId: "sewa", type: "expense", qty: 2, amount: 150 }),
    spend("gaji", 200),
    cash({ categoryId: "modal", amount: 9000 }),
    spend("prive", 50),
  ];
  const report = buildProfitLoss(current, [cash({ categoryId: "koin", amount: 500 }), spend("gaji", 600)], categories);

  it("mengelompokkan biaya, terbesar di atas, dan yang tanpa kelompok masuk Lain-lain", () => {
    expect(report.expense.groups.map((g) => [g.name, g.current, g.lines.map((l) => l.name)])).toEqual([
      ["Operasional", 400, ["sewa", "listrik"]],
      ["Lain-lain", 200, ["gaji"]],
    ]);
  });

  it("modal dan pengambilan owner tidak mengubah laba", () => {
    expect(report.profit).toEqual({ current: 400, previous: -100 });
    expect(report.excluded.map((l) => [l.name, l.current])).toEqual([["modal", 9000], ["prive", -50]]);
  });

  it("margin dihitung dari pendapatan", () => {
    expect(report.margin).toEqual({ current: 40, previous: -20 });
    expect(buildProfitLoss([spend("gaji", 5)], [], categories).margin.current).toBe(null);
  });

  it("tipe mengikuti transaksi, bukan kategorinya", () => {
    const odd = buildProfitLoss([cash({ categoryId: "listrik", type: "income", amount: 7 })], [], categories);
    expect([odd.income.current, odd.expense.current]).toEqual([7, 0]);
  });
});

it("perubahan dari rugi ke untung bernilai positif", () => {
  expect(changePercent(50, -100)).toBe(150);
  expect(changePercent(50, 0)).toBe(null);
});
