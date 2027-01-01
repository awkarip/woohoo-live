import { expect, it } from "vitest";
import { itemsTotal, parseItems } from "./cash-items";

const row = (name: string, price: string, qty = "") => ({ name, price, qty });
const error = (rows: ReturnType<typeof row>[], total = 1e6) => {
  const result = parseItems(rows, total);
  return result.ok ? "" : result.error;
};

it("membaca isi nota, melewati baris kosong, dan jumlah kosong berarti 1", () => {
  const result = parseItems([row("Kertas", "50rb", "2"), row("", ""), row("Gula", "15.000", "1,5"), row("Lem", "5.000")], 127_500);
  expect(result).toEqual({ ok: true, value: [{ name: "Kertas", qty: 2, price: 50_000 }, { name: "Gula", qty: 1.5, price: 15_000 }, { name: "Lem", qty: 1, price: 5_000 }] });
  expect(result.ok && itemsTotal(result.value)).toBe(127_500);
  expect(parseItems([], 1)).toEqual({ ok: true, value: [] });
});

it("menolak isian yang salah", () => {
  expect(error([row("", "5rb")])).toMatch(/nama barang/);
  expect(error([row("Lem", "")])).toMatch(/Lem: isi harga/);
  expect(error([row("Lem", "5rb", "0")])).toMatch(/Lem: jumlah/);
  expect(error([row("Lem", "5rb", "abc")])).toMatch(/Lem: jumlah/);
  expect(error([row("Lem", "5rb", "2")], 9_999)).toMatch(/melebihi/);
  expect(error(Array.from({ length: 51 }, () => row("Lem", "1")))).toMatch(/50/);
});
