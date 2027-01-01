import { describe, expect, it } from "vitest";
import { checkCash, countCashIssues } from "./cash-check";
import { cash } from "./test-helpers";
import type { CashCategory } from "./types";

const category = (id: string, changes: Partial<CashCategory> = {}): CashCategory => ({ id, name: id, type: "income", groupName: "", isSensitive: false, inProfitLoss: true, ...changes });
const categories = [category("c1"), category("modal", { inProfitLoss: false }), category("biaya", { type: "expense" })];
const issuesOf = (...list: Parameters<typeof cash>[0][]) => Object.fromEntries(checkCash(list.map((t) => cash(t)), categories));

describe("checkCash", () => {
  it("uang masuk tanpa asal ditandai, yang ada asalnya tidak", () => {
    expect(
      issuesOf({ id: "a", amount: 1 }, { id: "b", amount: 2, payee: "Brand" }, { id: "c", amount: 3, payoutKind: "gift", payoutMonth: "2026-12" }, { id: "d", amount: 4, categoryId: "modal" }),
    ).toEqual({ a: ["source"] });
  });

  it("pemasukan dengan kategori biaya ditandai salah jenis saja", () => {
    expect(issuesOf({ id: "a", categoryId: "biaya" }, { id: "b", categoryId: "biaya", type: "expense" })).toEqual({ a: ["type"] });
  });

  it("catatan kembar ditandai dua-duanya, dan nomor bukti membedakannya", () => {
    const twin = { categoryId: "biaya", type: "expense" } as const;
    expect(issuesOf({ ...twin, id: "a", description: "Listrik " }, { ...twin, id: "b", description: "listrik" })).toEqual({ a: ["duplicate"], b: ["duplicate"] });
    expect(issuesOf({ ...twin, id: "a", reference: "TF1" }, { ...twin, id: "b", reference: "TF2" })).toEqual({});
    expect(issuesOf({ ...twin, id: "a" }, { ...twin, id: "b", date: "2026-12-02" })).toEqual({});
  });

  it("nominal kosong tidak ikut dianggap kembar", () => {
    const empty = { categoryId: "biaya", type: "expense", amount: 0 } as const;
    expect(issuesOf({ ...empty, id: "a" }, { ...empty, id: "b" })).toEqual({ a: ["zero"], b: ["zero"] });
  });
});

it("jumlah per masalah, yang tidak ada dilewati", () => {
  const list = [cash({ id: "a", amount: 500 }), cash({ id: "b", amount: 500 }), cash({ id: "c", amount: 0, payee: "Brand" })];
  expect(countCashIssues(list, checkCash(list, categories))).toEqual([
    { issue: "source", count: 2, amount: 1000 },
    { issue: "duplicate", count: 2, amount: 1000 },
    { issue: "zero", count: 1, amount: 0 },
  ]);
});
