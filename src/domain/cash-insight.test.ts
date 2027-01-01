import { describe, expect, it } from "vitest";
import { groupCashByDay, matchSuggestions, rankCash, suggestCash } from "./cash-insight";
import { cash } from "./test-helpers";
import type { CashCategory } from "./types";

const category = (id: string): CashCategory => ({ id, name: `Biaya ${id}`, type: "expense", groupName: "", isSensitive: false, inProfitLoss: true });
const out = (categoryId: string, amount: number, changes = {}) => cash({ type: "expense", categoryId, amount, ...changes });
const list = [out("a", 500), out("b", 900, { qty: 2 }), out("c", 100), out("d", 50), cash({ amount: 9999 })];

describe("uang keluar per kategori", () => {
  it("yang kecil digabung dan totalnya tetap sama", () => {
    const rows = rankCash(list, [out("b", 1000), out("d", 20)], ["a", "b", "c", "d"].map(category), "expense", 3);
    expect(rows.map((r) => [r.key, r.current, r.previous])).toEqual([["b", 1800, 1000], ["a", 500, 0], ["", 150, 20]]);
    expect(rows[2]?.name).toBe("2 kategori lain");
  });

  it("tidak menggabung kalau muat", () => {
    expect(rankCash(list, [], [], "expense", 4).map((r) => r.key)).toEqual(["b", "a", "c", "d"]);
  });
});

describe("kas per hari", () => {
  const days = [out("a", 10, { code: "K0009" }), out("a", 20, { code: "K0010" }), cash({ date: "2026-12-03", amount: 70 })];

  it("hari dan kode terbaru di atas", () => {
    const grouped = groupCashByDay(days);
    expect(grouped.map((d) => [d.date, d.income, d.expense])).toEqual([["2026-12-03", 70, 0], ["2026-12-01", 0, 30]]);
    expect(grouped[1]?.transactions.map((t) => t.code)).toEqual(["K0010", "K0009"]);
  });
});

describe("saran isian kas", () => {
  const history = [
    out("a", 100, { description: "Listrik kantor", date: "2026-11-10" }),
    out("b", 120, { description: "listrik kantor ", date: "2026-12-10", payee: "PLN" }),
    out("c", 30, { description: "Token listrik" }),
    out("c", 30, { description: "Kasbon listrik", debtId: "d1" }),
    cash({ description: "Listrik diganti" }),
  ];
  const suggestions = suggestCash(history);

  it("yang sama digabung dan memakai isian terakhir", () => {
    expect(suggestions[0]).toMatchObject({ description: "listrik kantor", categoryId: "b", payee: "PLN", amount: 120, count: 2 });
  });

  it("hanya tipe yang dipilih, awalan didahulukan, kasbon tidak ikut", () => {
    expect(matchSuggestions(suggestions, "expense", "LIS", 5).map((s) => s.description)).toEqual(["listrik kantor", "Token listrik"]);
    expect(matchSuggestions(suggestions, "expense", "xyz", 5)).toEqual([]);
  });
});
