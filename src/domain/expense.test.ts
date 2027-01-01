import { expect, it } from "vitest";
import { expenseGroup, rankPayees } from "./expense";
import { cash } from "./test-helpers";

it("kelompok mengikuti pengaturan kategori", () => {
  expect(expenseGroup({ inProfitLoss: true, isSensitive: false })).toBe("office");
  expect(expenseGroup({ inProfitLoss: true, isSensitive: true })).toBe("salary");
  expect(expenseGroup({ inProfitLoss: false, isSensitive: true })).toBe("outside");
  expect(expenseGroup({ inProfitLoss: false, isSensitive: false })).toBe("outside");
});

it("menjumlahkan per penerima, yang belum diisi tetap terlihat di bawah", () => {
  const out = (payee: string, amount: number) => cash({ type: "expense", payee, amount });
  const list = [out("Warung A", 10), out("  warung  a", 15), out("PLN", 20), out("Toko", 5), out("", 99), cash({ payee: "TikTok", amount: 500 })];
  expect(rankPayees(list, [out("pln", 7)], 2).map((r) => [r.key, r.name, r.current, r.previous])).toEqual([
    ["warung a", "Warung A", 25, 0],
    ["pln", "PLN", 20, 7],
    ["", "Penerima belum diisi", 99, 0],
  ]);
});
