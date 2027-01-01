import { describe, expect, it } from "vitest";
import { buildOverview, chartSpan, coinMoves, groupIncomplete, hostMovers, spanToLoad, topByCoins } from "./overview";
import type { Period } from "./period";
import { account, cash, session } from "./test-helpers";

const month: Period = { kind: "month", from: "2026-12-01", to: "2026-12-31" };
const week: Period = { kind: "week", from: "2026-12-04", to: "2026-12-10" };
const day: Period = { kind: "day", from: "2026-12-10", to: "2026-12-10" };
const input = {
  period: month,
  rateOf: () => 16500 as number | null,
  opening: 100 as number | null,
  today: "2026-12-10",
  sessions: [
    session({ id: "p1", date: "2026-11-05", accounts: [account({ coins: 300 })] }),
    session({ id: "p2", date: "2026-11-25" }),
    session(),
    session({ id: "s2", date: "2026-12-10", status: null }),
  ],
  cash: [
    cash({ date: "2026-11-10", type: "expense", amount: 700 }),
    cash({ date: "2026-11-11", type: "expense", amount: 40 }),
    cash({ amount: 5000 }),
    cash({ date: "2026-12-10", type: "expense", amount: 2000 }),
  ],
};

// Sesi contoh punya USD 4 dan 1.000 koin.
describe("ringkasan beranda", () => {
  it("sebulan: sumbunya penuh, tapi grafiknya berhenti di data terakhir", () => {
    const o = buildOverview(input);
    expect([o.spans.length, o.trend.length, o.trend.at(-1)?.from]).toEqual([31, 10, "2026-12-10"]);
    expect([o.revenue, o.income, o.expense, o.totals.coins]).toEqual([132000, 5000, 2000, 2000]);
    expect(o.balance?.at(-1)).toMatchObject({ balance: 3100, expense: 2000 });
  });

  it("satu hari: angkanya sehari, grafiknya seminggu", () => {
    const o = buildOverview({ ...input, period: day, opening: 5100 });
    expect([o.totals.coins, o.income, o.expense, o.spans.length, o.averageCoins]).toEqual([1000, 0, 2000, 7, null]);
    expect(o.balance?.map((b) => b.balance)).toEqual([5100, 5100, 5100, 5100, 5100, 5100, 3100]);
    expect([o.comparison.from, o.comparison.to]).toEqual(["2026-12-09", "2026-12-09"]);
  });

  it("rentang panjang dikelompokkan dan jumlahnya tetap sama", () => {
    const o = buildOverview({ ...input, period: { kind: "custom", from: "2026-10-01", to: "2026-12-10" } });
    expect(o.trend.length).toBeLessThan(15);
    expect(o.trend.reduce((sum, p) => sum + p.coins, 0)).toBe(o.totals.coins);
    expect([o.totals.coins, o.averageCoins]).toEqual([3300, null]);
  });

  it("omzet memakai kurs bulannya masing-masing, dan kosong kalau salah satunya belum ada", () => {
    const period: Period = { kind: "custom", from: "2026-11-20", to: "2026-12-05" };
    const rates: Record<string, number> = { "2026-11": 10000, "2026-12": 20000 };
    expect(buildOverview({ ...input, period, rateOf: (m) => rates[m] ?? null }).revenue).toBe(120000);
    expect(buildOverview({ ...input, period, rateOf: (m) => (m === "2026-12" ? 20000 : null) }).revenue).toBe(null);
  });

  it("saldo yang belum bisa dihitung tidak ditampilkan sebagai nol", () => {
    expect(buildOverview({ ...input, opening: null }).balance).toBe(null);
  });

  it("bulan berjalan dibandingkan dengan tanggal yang sama, bulan selesai dengan sebulan penuh", () => {
    const running = buildOverview(input);
    expect([running.comparison.from, running.comparison.to, running.comparison.coins, running.comparison.expense]).toEqual(["2026-11-01", "2026-11-10", 300, 700]);
    expect(running.averageCoins).toBeCloseTo(1300 / 30);
    const done = buildOverview({ ...input, today: "2027-01-02" }).comparison;
    expect([done.to, done.coins, done.expense]).toEqual(["2026-11-30", 1300, 740]);
  });

  it("7 hari dibandingkan dengan 7 hari sebelumnya, walaupun beda bulan", () => {
    const o = buildOverview({ ...input, period: week });
    expect([o.comparison.from, o.comparison.to, o.comparison.coins, o.comparison.income]).toEqual(["2026-11-27", "2026-12-03", 1000, 5000]);
    expect(o.averageCoins).toBeCloseTo(1000 / 7);
  });

  it("periode kosong tetap aman", () => {
    const o = buildOverview({ ...input, sessions: [], cash: [] });
    expect([o.trend.length, o.totals.coins, o.revenue, o.balance?.length, o.endBalance]).toEqual([0, 0, 0, 0, 100]);
    expect(hostMovers(o, () => true, 3)).toBe(null);
  });

  it("membaca data dari awal pembandingnya atau awal grafiknya", () => {
    expect(chartSpan(day)).toEqual({ from: "2026-12-04", to: "2026-12-10" });
    expect(spanToLoad(day, "2026-12-10").from).toBe("2026-12-04");
    expect(spanToLoad(month, "2026-12-10").from).toBe("2026-11-01");
  });
});

describe("host", () => {
  const coins = (id: string, hostId: string, date: string, amount: number) => session({ id, hostId, date, accounts: [account({ coins: amount })] });
  const o = buildOverview({
    ...input,
    period: week,
    sessions: [
      coins("1", "naik", "2026-11-28", 100), coins("2", "naik", "2026-12-05", 900),
      coins("3", "turun", "2026-11-28", 800), coins("4", "turun", "2026-12-05", 200),
      coins("5", "tetap", "2026-11-28", 50), coins("6", "tetap", "2026-12-05", 50),
      coins("7", "keluar", "2026-11-28", 999), coins("8", "baru", "2026-12-06", 300),
    ],
  });

  it("teratas punya pembanding dan gerak harian", () => {
    expect(topByCoins(o, "host", 2)).toEqual([{ key: "naik", coins: 900, previous: 100 }, { key: "baru", coins: 300, previous: 0 }]);
    expect(coinMoves(o.sessions, "host", o.trend)("naik")).toEqual([0, 900, 0, 0, 0, 0, 0]);
  });

  it("yang naik dan turun paling jauh di atas, tanpa yang sudah keluar atau tidak berubah", () => {
    const movers = hostMovers(o, (id) => id !== "keluar", 3);
    expect(movers?.up.map((r) => r.key)).toEqual(["naik", "baru"]);
    expect(movers?.down).toEqual([{ key: "turun", coins: 200, previous: 800 }]);
  });
});

it("data belum lengkap dikelompokkan per masalah, yang disetujui tidak ikut", () => {
  const groups = groupIncomplete([
    session({ status: null }),
    session({ id: "s2", status: null, date: "2026-12-03" }),
    session({ id: "s3", status: null, date: "2026-12-03" }),
    session({ id: "s4", review: { result: "rejected", note: "USD salah" } }),
    session({ id: "s5", review: { result: "approved", note: "" } }),
  ]);
  expect(groups).toEqual([
    { reason: "Status kosong", count: 3, dates: [{ date: "2026-12-03", count: 2 }, { date: "2026-12-01", count: 1 }] },
    { reason: "Ditolak, perlu diperbaiki", count: 1, dates: [{ date: "2026-12-01", count: 1 }] },
  ]);
});
