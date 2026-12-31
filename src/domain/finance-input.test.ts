import { describe, expect, it } from "vitest";
import { findSameCash, parseBalance, parseCash, parseRate, type Checked } from "./finance-input";
import { cash } from "./test-helpers";

const valueOf = <T,>(result: Checked<T>) => (result.ok ? result.value : "ditolak");
const form = { date: "2026-12-01", categoryId: "c1", description: " Beli lampu ", qty: "", amount: "124.300" };

describe("kas", () => {
  it("qty kosong dianggap 1", () => {
    expect(valueOf(parseCash(form))).toEqual({ date: "2026-12-01", categoryId: "c1", description: "Beli lampu", qty: 1, amount: 124300 });
  });

  it.each([
    ["tanggal", { date: "2026-02-30" }],
    ["kategori", { categoryId: "" }],
    ["keterangan", { description: "  " }],
    ["Qty", { qty: "0" }],
    ["Qty", { qty: "1.500" }],
    ["Qty", { qty: "1,234" }],
    ["Nominal", { amount: "" }],
    ["Nominal", { amount: "0" }],
    ["Nominal", { amount: "-5" }],
    ["Nominal", { amount: "12,5" }],
    ["Nominal", { amount: "9999999999999" }],
  ])("menolak %s yang salah: %j", (word, changes) => {
    const result = parseCash({ ...form, ...changes });
    expect(result.ok ? "" : result.error.toLowerCase()).toContain(word.toLowerCase());
  });

  it("menemukan transaksi yang mungkin tercatat dua kali", () => {
    const input = { date: "2026-12-01", categoryId: "c1", description: "lain", qty: 2, amount: 500 };
    const existing = cash({ id: "k9", amount: 1000 });
    expect(findSameCash(input, null, [existing])?.id).toBe("k9");
    expect(findSameCash(input, "k9", [existing])).toBeUndefined();
    expect(findSameCash({ ...input, date: "2026-12-02" }, null, [existing])).toBeUndefined();
  });
});

it.each([["17.900", 17900], ["17900", 17900], ["17.900,50", 17900.5], ["17,9", "ditolak"], ["179000", "ditolak"], ["", "ditolak"], ["-17900", "ditolak"], ["abc", "ditolak"]])(
  "kurs %s",
  (text, expected) => expect(valueOf(parseRate(text))).toBe(expected),
);

it.each([["4.321.050", 4321050], ["-1.234.567", -1234567], ["\u22121.234.567", -1234567], ["0", 0], ["-0", 0], ["", "ditolak"], ["1,5", "ditolak"], ["--5", "ditolak"]])(
  "saldo %s",
  (text, expected) => expect(valueOf(parseBalance(text))).toBe(expected),
);
