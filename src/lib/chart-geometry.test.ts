import { describe, expect, it } from "vitest";
import { chartScale } from "./chart-geometry";

describe("sumbu grafik", () => {
  it("mulai dari nol, dan turun kalau ada yang minus", () => {
    expect(chartScale([35, 80])).toEqual({ min: 0, max: 80, ticks: [0, 20, 40, 60, 80] });
    expect(chartScale([-30, 50])).toEqual({ min: -40, max: 60, ticks: [-40, -20, 0, 20, 40, 60] });
    expect(chartScale([]).max).toBeGreaterThan(0);
  });
});
