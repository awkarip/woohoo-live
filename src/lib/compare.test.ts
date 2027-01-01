import { describe, expect, it } from "vitest";
import { describeChange, formatPeriod, shortChange } from "./compare";

describe("pembanding", () => {
  it.each([
    [112, 100, "Naik 12% dari bulan lalu", "+12%"],
    [88, 100, "Turun 12% dari bulan lalu", "-12%"],
    [100, 100, "Sama dengan bulan lalu", "sama"],
    [5, 0, "", "baru"],
    [7500, 100, "75x lipat dari bulan lalu", "75x"],
  ])("%d dari %d", (current, previous, long, short) => {
    expect([describeChange(current, previous), shortChange(current, previous)]).toEqual([long, short]);
  });

  it("menulis masa sependek mungkin", () => {
    const periods = [["2026-11-01", "2026-11-10"], ["2026-11-27", "2026-12-03"], ["2026-12-01", "2026-12-01"]] as const;
    expect(periods.map(([from, to]) => formatPeriod({ from, to }))).toEqual(["1-10 Nov", "27 Nov-3 Des", "1 Des"]);
  });
});
