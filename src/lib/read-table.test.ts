import { expect, it } from "vitest";
import { buildExcel } from "./excel";
import { parseCsv, readTable } from "./read-table";

it("membaca csv dengan tanda kutip, titik koma, dan BOM", () => {
  expect(parseCsv('\uFEFFCreator,Total Diamonds\r\n"a, b","1,234"\r\n"x""y",2')).toEqual([["Creator", "Total Diamonds"], ["a, b", "1,234"], ['x"y', "2"]]);
  expect(parseCsv("Kreator;Berlian\nalya;5")).toEqual([["Kreator", "Berlian"], ["alya", "5"]]);
});

it("membaca xlsx, memilih sheet yang berisi berlian, dan sel kosong tidak menggeser kolom", async () => {
  const text = (title: string) => ({ title, kind: "text" as const, width: 10 });
  const content = await buildExcel([
    { name: "Info", columns: [text("Catatan")], rows: [["x"]] },
    { name: "Data", columns: [text("Creator"), text("Tier"), { title: "Total Diamonds", kind: "whole", width: 10 }], rows: [["alya", null, 5]] },
  ]);
  expect(await readTable(new File([content], "data.xlsx"))).toEqual([["Creator", "Tier", "Total Diamonds"], ["alya", undefined, 5]]);
});

it("menolak file yang bukan Excel", async () => {
  await expect(readTable(new File(["halo"], "x.xlsx"))).rejects.toThrow();
});
