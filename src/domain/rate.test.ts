import { expect, test } from "vitest";
import { rateChanges } from "./rate";

const row = (month: string, rate: number) => ({ month, rate });

test("hanya bulan yang kursnya berubah, terbaru di atas", () => {
  const rates = [row("2026-04", 16_000), row("2026-03", 15_000), row("2026-02", 16_000), row("2026-01", 16_000)];
  expect(rateChanges(rates)).toEqual([row("2026-04", 16_000), row("2026-03", 15_000), row("2026-01", 16_000)]);
});

test("belum ada kurs", () => {
  expect(rateChanges([])).toEqual([]);
});
