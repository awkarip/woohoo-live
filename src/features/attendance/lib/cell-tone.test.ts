import { expect, it } from "vitest";
import { toneOf } from "./cell-tone";

it("jam kerja biasa tidak berwarna", () => {
  expect(["6:00", "18:30", "9", "", "pagi"].map(toneOf)).toEqual([null, null, null, null, null]);
});

it("gambar menulis statusnya, bukan kodenya", () => {
  expect(["S", "I", "TK", "C", "PH", "L"].map((text) => toneOf(text)?.imageText)).toEqual(["SAKIT", "IZIN", "TANPA KET.", "CUTI", "PUBLIC HOLIDAY", "LIBUR"]);
});

it("izin, sakit, dan tanpa keterangan beda warna", () => {
  expect(new Set(["I", "S", "TK"].map((text) => toneOf(text)?.fill)).size).toBe(3);
});
