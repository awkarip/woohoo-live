import { describe, expect, it } from "vitest";
import { buildOverview } from "./overview";
import { cash, session } from "./test-helpers";

const input = {
  month: "2026-12",
  lastSevenDays: false,
  rate: 17900,
  openingBalance: 100,
  sessions: [session(), session({ id: "s2", date: "2026-12-10", status: null })],
  cash: [cash({ amount: 5000 }), cash({ date: "2026-12-10", type: "expense", amount: 2000 })],
};

// Sesi contoh punya USD 4 dan 1.000 koin, dan keduanya punya hasil.
describe("ringkasan beranda", () => {
  it("menghitung sebulan sampai tanggal terakhir yang ada datanya", () => {
    const o = buildOverview(input);
    expect([o.from, o.to, o.trend.length]).toEqual(["2026-12-01", "2026-12-10", 10]);
    expect([o.revenue, o.income, o.expense, o.closingBalance]).toEqual([143200, 5000, 2000, 3100]);
    expect(o.incomplete.map((i) => i.reason)).toEqual(["Status kosong"]);
  });

  it("7 hari terakhir tidak mengubah saldo akhir bulan", () => {
    const o = buildOverview({ ...input, lastSevenDays: true });
    expect([o.from, o.income, o.expense, o.closingBalance]).toEqual(["2026-12-04", 0, 2000, 3100]);
  });

  it("kurs dan saldo yang kosong tidak ditampilkan sebagai nol", () => {
    const o = buildOverview({ ...input, rate: null, openingBalance: null });
    expect([o.revenue, o.closingBalance]).toEqual([null, null]);
  });

  it("bulan kosong tetap aman", () => {
    const o = buildOverview({ ...input, sessions: [], cash: [] });
    expect([o.trend.length, o.totals.coins, o.closingBalance]).toEqual([1, 0, 100]);
  });
});
