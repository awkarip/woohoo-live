import { describe, expect, it } from "vitest";
import { dateRange, daysInMonth, isDate, isMonth, shiftMonth, todayInJakarta } from "./calendar";

describe("tanggal", () => {
  it("memakai hari di Jakarta, bukan hari di server", () => {
    expect(todayInJakarta(new Date("2026-12-31T16:59:00Z"))).toBe("2026-12-31");
    expect(todayInJakarta(new Date("2026-12-31T17:00:00Z"))).toBe("2027-01-01");
  });

  it("menolak tanggal dan bulan yang tidak ada", () => {
    expect(isDate("2026-02-28")).toBe(true);
    expect(isDate("2026-02-30")).toBe(false);
    expect(isDate("ngawur")).toBe(false);
    expect(isMonth("2026-12")).toBe(true);
    expect(isMonth("2026-13")).toBe(false);
  });

  it("melewati pergantian bulan dan tahun", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(daysInMonth("2028-02")).toBe(29);
    expect(dateRange("2026-12-30", "2027-01-02")).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  });
});