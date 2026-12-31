import { strFromU8, unzipSync } from "fflate";
import { expect, it } from "vitest";
import { buildExcel, type ExcelSheet } from "./excel";

async function readSheet(sheet: ExcelSheet) {
  const files = unzipSync(new Uint8Array(await buildExcel([sheet])));
  const read = (path: string) => strFromU8(files[path] ?? new Uint8Array());
  return { cells: read("xl/worksheets/sheet1.xml"), strings: read("xl/sharedStrings.xml") };
}
const cellOf = (xml: string, address: string) => new RegExp(`<c r="${address}"[^>]*?(?:/>|>.*?</c>)`).exec(xml)?.[0] ?? "";
const numberOf = (xml: string, address: string) => Number(/<v>(.*?)<\/v>/.exec(cellOf(xml, address))?.[1]);

it("angka, durasi, dan tanggal bisa dihitung lagi di Excel", async () => {
  const { cells, strings } = await readSheet({
    name: "Uji",
    columns: [
      { title: "Tanggal", kind: "date", width: 10 },
      { title: "Durasi", kind: "duration", width: 10 },
      { title: "Omzet", kind: "rupiah", width: 10 },
    ],
    rows: [["2026-10-01", 123456, -1234567]],
    footer: [["Total", 60, 5]],
  });
  // 46296 adalah nomor seri Excel untuk 1 Oktober 2026.
  expect(numberOf(cells, "A2")).toBe(46296);
  expect(numberOf(cells, "B2") * 1440).toBeCloseTo(123456, 6);
  expect(numberOf(cells, "C2")).toBe(-1234567);
  expect(numberOf(cells, "B3") * 1440).toBeCloseTo(60, 6);
  expect(strings).toContain("Total");
});

it("teks yang mirip rumus tetap menjadi teks", async () => {
  const { cells, strings } = await readSheet({
    name: "Uji",
    columns: [{ title: "Nama", kind: "text", width: 10 }],
    rows: [["=1+1"], ["<b>&"]],
  });
  expect(cells).not.toContain("<f>");
  expect(cellOf(cells, "A2")).toMatch(/t="(s|inlineStr)"/);
  expect(cells + strings).toContain("=1+1");
  expect(cells + strings).toContain("&lt;b&gt;&amp;");
});
