import { expect, it } from "vitest";
import { sortByValue, swapIds } from "./sort";

const people = [{ name: "CITRA", late: 5 }, { name: "ALYA", late: null }, { name: "DARA", late: 12 }, { name: "BUNGA", late: 5 }];
const names = (direction: "asc" | "desc") => sortByValue(people, (p) => p.late, direction).map((p) => p.name);

it("yang kosong selalu di bawah, yang sama urut nama", () => {
  expect(names("asc")).toEqual(["BUNGA", "CITRA", "DARA", "ALYA"]);
  expect(names("desc")).toEqual(["DARA", "BUNGA", "CITRA", "ALYA"]);
});
it("urut nama dari dua arah", () => {
  expect(sortByValue(people, (p) => p.name, "desc").map((p) => p.name)).toEqual(["DARA", "CITRA", "BUNGA", "ALYA"]);
});
it("menukar dua orang tanpa menggeser yang lain", () => {
  expect(swapIds(["a", "b", "c", "d"], "d", "b")).toEqual(["a", "d", "c", "b"]);
});
