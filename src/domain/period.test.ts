import { describe, expect, it } from "vitest";
import { netCash } from "./finance";
import { balanceMonth, bucketSize, flowBuckets, monthsIn, movePeriod, previousSpan, resolvePeriod, spanDays, splitSpan, type PeriodKind } from "./period";
import { cash } from "./test-helpers";

const TODAY = "2026-12-20";
const resolve = (kind: PeriodKind, choice: Partial<Record<"month" | "date" | "from" | "to", string>> = {}) =>
  resolvePeriod({ kind, month: "", date: "", from: "", to: "", ...choice }, "2026-12", TODAY);

describe("memilih periode", () => {
  it("hari dan 7 hari mulai dari hari ini, atau akhir bulan kalau bulannya sudah lewat", () => {
    expect(resolve("day")).toEqual({ kind: "day", from: TODAY, to: TODAY });
    expect(resolve("day", { month: "2026-11" }).to).toBe("2026-11-30");
    expect(resolve("week", { date: "2026-12-03" })).toEqual({ kind: "week", from: "2026-11-27", to: "2026-12-03" });
  });

  it("rentang terbalik dibetulkan, yang salah diganti, dan yang terlalu panjang dipotong", () => {
    expect(resolve("custom", { from: "2026-12-10", to: "2026-11-25" })).toEqual({ kind: "custom", from: "2026-11-25", to: "2026-12-10" });
    expect(resolve("custom", { from: "ngawur", to: "2026-12-10" })).toEqual({ kind: "custom", from: "2026-12-01", to: "2026-12-31" });
    expect(spanDays(resolve("custom", { from: "2020-01-01", to: "2026-12-10" }))).toBe(366);
  });

  it("pembanding sama panjang, dan bulan berjalan dibandingkan sampai tanggal yang sama", () => {
    expect(previousSpan(resolve("day"), TODAY)).toEqual({ from: "2026-12-19", to: "2026-12-19" });
    expect(previousSpan(resolve("week", { date: "2026-12-14" }), TODAY)).toEqual({ from: "2026-12-01", to: "2026-12-07" });
    expect(previousSpan(resolve("month"), TODAY)).toEqual({ from: "2026-11-01", to: "2026-11-20" });
    expect(previousSpan(resolve("month", { month: "2026-11" }), TODAY)).toEqual({ from: "2026-10-01", to: "2026-10-31" });
  });

  it("maju dan mundur", () => {
    expect([movePeriod(resolve("day"), 1), movePeriod(resolve("week"), -1), movePeriod(resolve("month"), 1)]).toEqual(["2026-12-21", "2026-12-13", "2027-01"]);
  });
});

it("saldo awal untuk periode yang mulai sebelum pencatatan saldo", () => {
  const span = { from: "2026-10-05", to: "2026-12-31" };
  expect(balanceMonth(span, "2026-09", [])).toBe("2026-10");
  expect(balanceMonth(span, "2026-12", [cash()])).toBe("2026-12");
  expect(balanceMonth(span, "2026-12", [cash({ date: "2026-11-30" })])).toBe(null);
  expect(balanceMonth(span, "2027-01", [])).toBe(null);
  expect(balanceMonth(span, null, [])).toBe(null);
});

describe("potongan grafik", () => {
  it.each([["2026-12-01", "2026-12-31", "day", 31], ["2026-10-01", "2026-12-31", "week", 14], ["2026-01-15", "2026-12-10", "month", 12]])("%s sampai %s per %s", (from, to, size, count) => {
    const spans = splitSpan({ from, to });
    expect([bucketSize({ from, to }), spans.length, spans[0]?.from, spans.at(-1)?.to]).toEqual([size, count, from, to]);
    expect(spans.reduce((sum, span) => sum + spanDays(span), 0)).toBe(spanDays({ from, to }));
  });

  it("jumlahnya sama dengan kasnya, dan saldo terakhir sama dengan saldo akhir", () => {
    const list = [cash({ date: "2026-12-01", amount: 500 }), cash({ date: "2026-12-03", type: "expense", amount: 200 })];
    const buckets = flowBuckets(splitSpan({ from: "2026-12-01", to: "2026-12-03" }), list, 1000);
    expect(buckets.map((b) => [b.income, b.expense, b.balance])).toEqual([[500, 0, 1500], [0, 0, 1500], [0, 200, 1300]]);
    expect(buckets.at(-1)?.balance).toBe(1000 + netCash(list));
    expect(flowBuckets([{ from: "2026-12-01", to: "2026-12-03" }], list, null)[0]?.balance).toBe(null);
  });

  it("bulan yang harus dibaca", () => {
    expect(monthsIn({ from: "2026-11-27", to: "2027-01-02" })).toEqual(["2026-11", "2026-12", "2027-01"]);
  });
});
