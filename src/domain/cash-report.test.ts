import { expect, it } from "vitest";
import { averageOf, cashTotals, operatingCash, reportRows, sortReport } from "./cash-report";
import { cash } from "./test-helpers";
import type { CashCategory } from "./types";

const category = (id: string, inProfitLoss: boolean): CashCategory => ({ id, name: id, type: "income", groupName: "", isSensitive: false, inProfitLoss });

it("modal dan jenis lain tidak ikut", () => {
  const list = [cash({ id: "a", categoryId: "koin" }), cash({ id: "b", categoryId: "modal" }), cash({ id: "c", categoryId: "koin", type: "expense" })];
  expect(operatingCash(list, [category("koin", true), category("modal", false)], "income").map((t) => t.id)).toEqual(["a"]);
});

it("menjumlahkan per kunci, dan yang hanya ada di masa lalu tetap tampil", () => {
  const now = [cash({ walletId: "x", amount: 90, payoutGross: 100 }), cash({ walletId: "x", amount: 30 }), cash({ walletId: "y", amount: 50, hasReceipt: true })];
  const before = [cash({ walletId: "z", amount: 10 })];
  const rows = sortReport(reportRows(now, before, (t) => t.walletId, (key) => key.toUpperCase()), "total", "desc");
  expect(rows.map((r) => [r.name, r.count, r.gross, r.total, r.largest, r.previous])).toEqual([["X", 2, 130, 120, 90, 0], ["Y", 1, 50, 50, 50, 0], ["Z", 0, 0, 0, 0, 10]]);
  const total = cashTotals(now, before);
  expect(rows.reduce((sum, r) => sum + r.total, 0)).toBe(total.total);
  expect(rows.reduce((sum, r) => sum + r.previous, 0)).toBe(total.previous);
  expect(total.noReceipt).toBe(2);
});

it("urutan dan rata-rata", () => {
  const now = [cash({ walletId: "b", amount: 10 }), cash({ walletId: "b", amount: 10 }), cash({ walletId: "a", amount: 15 })];
  const rows = reportRows(now, [], (t) => t.walletId, (key) => key);
  const order = (...args: Parameters<typeof sortReport> extends [unknown, ...infer R] ? R : never) => sortReport(rows, ...args).map((r) => r.name);
  expect([order("total", "desc"), order("average", "desc"), order("name", "asc")]).toEqual([["b", "a"], ["a", "b"], ["a", "b"]]);
  expect(averageOf({ count: 0, total: 0 })).toBe(0);
});
