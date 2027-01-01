import { describe, expect, it } from "vitest";
import { parseClock, parseDecimal, parseDuration, parseWhole, type Parsed, parseMoney } from "./parse-input";

const value = (parsed: Parsed) => (parsed.ok ? parsed.value : "ditolak");

describe("membaca isian", () => {
  it.each([["3420", 3420], ["3.420", 3420], ["1.234.567", 1234567], ["", null], ["3.42", "ditolak"], ["-5", "ditolak"], ["3,5", "ditolak"], ["abc", "ditolak"]])(
    "bilangan bulat %s",
    (text, expected) => expect(value(parseWhole(text))).toBe(expected),
  );

  it.each([["13,67", 13.67], ["13.67", 13.67], ["1.234,5", 1234.5], ["13", 13], ["", null], ["1.500", "ditolak"], ["1.2,3", "ditolak"], ["-1", "ditolak"]])(
    "USD %s",
    (text, expected) => expect(value(parseDecimal(text))).toBe(expected),
  );

  it.each([["8:05", 485], ["8.05", 485], ["805", 485], ["8", 480], ["24:00", 1440], ["", null], ["24:01", "ditolak"], ["8:60", "ditolak"], ["8:5", "ditolak"]])(
    "durasi %s",
    (text, expected) => expect(value(parseDuration(text))).toBe(expected),
  );

  it("jam 24:00 sama dengan 0:00", () => {
    expect(value(parseClock("24:00"))).toBe(0);
    expect(value(parseClock("23:59"))).toBe(1439);
    expect(value(parseClock(""))).toBe(null);
  });
});

describe("nominal rupiah", () => {
  it.each([["250.000", 250_000], ["250rb", 250_000], ["1,5jt", 1_500_000], ["1.5 juta", 1_500_000], ["12K", 12_000], ["", null]])("%s", (text, value) => {
    expect(parseMoney(text)).toEqual({ ok: true, value });
  });

  it.each(["1.500rb", "1,5", "dua juta", "-5rb"])("menolak %s", (text) => {
    expect(parseMoney(text)).toEqual({ ok: false });
  });
});
