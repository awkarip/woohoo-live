import { expect, test } from "vitest";
import { calmName } from "./format";

test.each([
  ["BIAYA TETAP", "Biaya tetap"],
  ["Biaya Listrik", "Biaya Listrik"],
  ["BPJS", "BPJS"],
])("calmName %s", (name, expected) => {
  expect(calmName(name)).toBe(expected);
});
