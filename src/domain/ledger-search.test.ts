import { expect, it } from "vitest";
import { searchLedger } from "./ledger-search";
import type { LedgerRow } from "./wallet";

const row = (code: string, amount: number, categoryId: string | null, balance: number): LedgerRow => ({ key: code, code, date: "2026-12-01", title: "Contoh", categoryId, walletId: "w1", payee: "", reference: "", amount, balance });
const rows = [row("K1", 1000, "a", 1000), row("K2", -250000, "b", -249000), row("T1", 500, null, -248500)];
const names = new Map([["b", "Listrik"]]);
const find = (...[kind, query]: [Parameters<typeof searchLedger>[1], string]) => searchLedger(rows, kind, query, names).map((r) => [r.code, r.balance]);

it("menyaring jenis tanpa mengubah saldo berjalan", () => {
  expect(find("in", "")).toEqual([["K1", 1000]]);
  expect(find("out", "")).toEqual([["K2", -249000]]);
  expect(find("transfer", "")).toEqual([["T1", -248500]]);
});

it("mencari kategori dan nominal", () => {
  expect(find("all", "listrik 250.000")).toEqual([["K2", -249000]]);
  expect(find("in", "listrik")).toEqual([]);
});
