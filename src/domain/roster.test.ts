import { describe, expect, it } from "vitest";
import { findSimilarName, parseHostName, parseUsername, type NameResult } from "./roster";

const value = (result: NameResult) => (result.ok ? result.value : "ditolak");

describe("nama", () => {
  it.each([["  alya   putri ", "ALYA PUTRI"], ["ALYA", "ALYA"], ["   ", "ditolak"], ["x".repeat(61), "ditolak"]])(
    "host %j",
    (text, expected) => expect(value(parseHostName(text))).toBe(expected),
  );

  it.each([["@Alya.Live", "alya.live"], [" bunga_game ", "bunga_game"], ["", "ditolak"], ["@", "ditolak"], ["alya live", "ditolak"], ["alya-live", "ditolak"], ["=1+1", "ditolak"]])(
    "username %j",
    (text, expected) => expect(value(parseUsername(text))).toBe(expected),
  );
});

describe("nama mirip", () => {
  it.each([
    ["MARSYA", "MARYSA"],
    ["RATIKA", "RATTIKA"],
    ["alyalive2", "alyalive02"],
    ["alya", "alya_"],
    ["alya.live", "alya_live"],
    ["ALYA PUTRI", "ALYAPUTRI"],
  ])("%s dan %s", (a, b) => {
    expect(findSimilarName(a, ["LAIN", b])).toBe(b);
    expect(findSimilarName(b, [a])).toBe(a);
  });

  it.each([
    ["UMI", "AMI"],
    ["LIA", "LIVA"],
    ["BUNGA", "CITRA"],
    ["KIRANA", "KIRANTI"],
  ])("%s dan %s tidak diperingatkan", (a, b) => {
    expect(findSimilarName(a, [b])).toBe(null);
  });
});
