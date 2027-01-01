import { expect, it } from "vitest";
import { fitWithin, isJpeg } from "./receipt";

it("mengenali JPEG dari isinya", () => {
  expect(isJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
  expect(isJpeg(new TextEncoder().encode("<svg>"))).toBe(false);
  expect(isJpeg(new Uint8Array())).toBe(false);
});

it("memperkecil sisi terpanjang tanpa mengubah perbandingan", () => {
  expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
  expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  expect(fitWithin(10_000, 2, 1600)).toEqual({ width: 1600, height: 1 });
});
