import { describe, expect, it } from "vitest";
import { netCash, openingBalanceFor, rateForMonth, revenueRupiah, sumCash } from "./finance";
import { cash } from "./test-helpers";

describe("kurs dan omzet", () => {
  const rates = { "2026-10": 16500, "2026-12": 18000 };

  it("memakai kurs bulan terakhir kalau bulan itu kosong", () => {
    expect(rateForMonth(rates, "2026-10")).toBe(16500);
    expect(rateForMonth(rates, "2026-11")).toBe(16500);
    expect(rateForMonth(rates, "2027-01")).toBe(18000);
    expect(rateForMonth(rates, "2026-09")).toBe(null);
  });

  it("mengubah kurs Desember tidak mengubah Oktober dan November", () => {
    const changed = { ...rates, "2026-12": 20000 };
    expect(rateForMonth(changed, "2026-10")).toBe(16500);
    expect(rateForMonth(changed, "2026-11")).toBe(16500);
  });

  it("membulatkan sekali di akhir", () => {
    expect(revenueRupiah(1234.56, 16500)).toBe(20_370_240);
    expect(revenueRupiah(0.01, 17950.5)).toBe(180);
  });
});

describe("kas", () => {
  const list = [
    cash({ date: "2026-10-31", amount: 5000 }),
    cash({ date: "2026-11-01", type: "expense", qty: 2, amount: 1000 }),
    cash({ date: "2026-12-01", amount: 700 }),
  ];

  it("mengalikan qty dan memisahkan masuk dari keluar", () => {
    expect([sumCash(list, "income"), sumCash(list, "expense"), netCash(list)]).toEqual([5700, 2000, 3700]);
  });

  it("saldo awal meneruskan saldo bulan sebelumnya", () => {
    const opening = { month: "2026-10", amount: 100 };
    expect(openingBalanceFor("2026-10", opening, list)).toBe(100);
    expect(openingBalanceFor("2026-11", opening, list)).toBe(5100);
    expect(openingBalanceFor("2026-12", opening, list)).toBe(3100);
    expect(openingBalanceFor("2026-09", opening, list)).toBe(null);
  });
});