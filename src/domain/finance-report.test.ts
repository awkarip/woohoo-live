import { expect, it } from "vitest";
import { netCash } from "./finance";
import { balanceBridge, missingReceipts, monthlyResults, profitMatrix, trimEmptyMonths, walletFlows } from "./finance-report";
import { buildProfitLoss } from "./profit-loss";
import { cash } from "./test-helpers";
import type { CashCategory, Wallet } from "./types";

const category = (id: string, type: "income" | "expense", inProfitLoss = true, groupName = ""): CashCategory => ({ id, name: id, type, groupName, isSensitive: false, inProfitLoss });
const categories = [category("koin", "income", true, "Live"), category("makan", "expense", true, "Kantor"), category("listrik", "expense", true, "Kantor"), category("modal", "income", false), category("owner", "expense", false)];
const income = (categoryId: string, amount: number) => cash({ categoryId, amount });
const expense = (categoryId: string, amount: number) => cash({ categoryId, amount, type: "expense" });
const months = [
  { month: "2026-10", cash: [] },
  { month: "2026-11", cash: [income("koin", 1000), expense("makan", 400)] },
  { month: "2026-12", cash: [income("koin", 2000), income("modal", 500), expense("listrik", 300), expense("owner", 100)] },
];

it("bulan kosong di awal dibuang, tapi bulan terakhir selalu ada", () => {
  expect(trimEmptyMonths(months).map((m) => m.month)).toEqual(["2026-11", "2026-12"]);
  expect(trimEmptyMonths([{ month: "2026-11", cash: [] }, { month: "2026-12", cash: [] }]).map((m) => m.month)).toEqual(["2026-12"]);
});

it("saldo bulan lalu dihitung mundur, dan kosong sebelum bulan saldo awal", () => {
  const rows = monthlyResults(months, categories, 5000, "2026-11");
  expect(rows.map((r) => [r.month, r.income, r.expense, r.profit, r.balance])).toEqual([
    ["2026-10", 0, 0, 0, null],
    ["2026-11", 1000, 400, 600, 2900],
    ["2026-12", 2000, 300, 1700, 5000],
  ]);
  expect(monthlyResults(months, categories, null, null).every((r) => r.balance === null)).toBe(true);
});

it("laba rugi per bulan sama dengan laba rugi satu bulan", () => {
  const { income: masuk, expense: keluar, profit } = profitMatrix(months, categories);
  expect(masuk.total).toEqual([0, 1000, 2000]);
  expect(keluar.groups.map((g) => [g.name, g.values, g.lines.map((l) => l.name)])).toEqual([["Kantor", [0, 400, 300], ["makan", "listrik"]]]);
  expect(profit).toEqual(months.map((m) => buildProfitLoss(m.cash, [], categories).profit.current));
});

it("alur saldo selalu pas sampai saldo akhir", () => {
  const list = [...(months[2]?.cash ?? []), expense("hilang", 50)];
  const bridge = balanceBridge(buildProfitLoss(list, [], categories), 1000, 1000 + netCash(list));
  expect(bridge).toMatchObject({ opening: 1000, income: 2000, expense: 300, unknown: -50, closing: 3050 });
  expect(bridge.excluded.map((l) => [l.name, l.current])).toEqual([["modal", 500], ["owner", -100]]);
});

it("pergerakan rekening: transfer dipisah dari uang masuk dan keluar", () => {
  const wallet = (id: string, status: Wallet["status"] = "AKTIF"): Wallet => ({ id, name: id, type: "bank", status, isDefault: id === "w1" });
  const transfer = { id: "t1", code: "T1", date: "2026-12-02", fromId: "w1", toId: "w2", amount: 300, note: "" };
  const rows = walletFlows([wallet("w1"), wallet("w2"), wallet("w3", "NONAKTIF")], new Map([["w1", 1000]]), [income("koin", 200), expense("makan", 50)], [transfer]);
  expect(rows.map((r) => [r.wallet.id, r.opening, r.moneyIn, r.moneyOut, r.transfer, r.closing])).toEqual([["w1", 1000, 200, 50, -300, 850], ["w2", 0, 0, 0, 300, 300]]);
});

it("bukti yang kurang hanya dihitung dari uang keluar", () => {
  expect(missingReceipts([income("koin", 9), expense("makan", 5), cash({ type: "expense", hasReceipt: true })])).toEqual({ count: 1, amount: 5 });
});
