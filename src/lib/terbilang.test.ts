import { expect, it } from "vitest";
import { formatDuration, formatMonthLong } from "./format";
import { terbilang } from "./terbilang";

it.each([
  [0, "Nol rupiah"],
  [11, "Sebelas rupiah"],
  [19, "Sembilan belas rupiah"],
  [20, "Dua puluh rupiah"],
  [105, "Seratus lima rupiah"],
  [1_100, "Seribu seratus rupiah"],
  [11_000, "Sebelas ribu rupiah"],
  [100_000, "Seratus ribu rupiah"],
  [1_001_000, "Satu juta seribu rupiah"],
  [2_710_000, "Dua juta tujuh ratus sepuluh ribu rupiah"],
  [12_345_678, "Dua belas juta tiga ratus empat puluh lima ribu enam ratus tujuh puluh delapan rupiah"],
  [1_000_000_000, "Satu miliar rupiah"],
  [-50_000, "Minus lima puluh ribu rupiah"],
])("%d ditulis %s", (value, text) => {
  expect(terbilang(value)).toBe(text);
});

it("durasi dan bulan di slip ditulis lengkap", () => {
  expect([0, 45, 180, 197].map(formatDuration)).toEqual(["0 menit", "45 menit", "3 jam", "3 jam 17 menit"]);
  expect(formatMonthLong("2026-12")).toBe("Desember 2026");
});
