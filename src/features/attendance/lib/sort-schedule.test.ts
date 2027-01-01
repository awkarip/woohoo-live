import { expect, it } from "vitest";
import { groupPeople, matchesName, sortPeople } from "./group-people";
import { sortSchedule } from "./sort-schedule";

const people = [
  { personId: "1", name: "CITRA", division: "Host" },
  { personId: "2", name: "WULAN", division: "Manager" },
  { personId: "3", name: "ALYA", division: "Host" },
];
const names = (list: { name: string }[]) => list.map((p) => p.name);

it("urut posisi tetap per divisi, urutan lain mencampur semuanya", () => {
  expect(groupPeople(people).map(names)).toEqual([["ALYA", "CITRA"], ["WULAN"]]);
  expect(sortPeople(people, null, "desc").map(names)).toEqual([["WULAN"], ["ALYA", "CITRA"]]);
  expect(sortPeople(people, (p) => p.name, "desc").map(names)).toEqual([["WULAN", "CITRA", "ALYA"]]);
});

it("jadwal urut jam dari hari pertama yang ada jamnya, yang kosong di bawah", () => {
  const cells: Record<string, string> = { "1 a": "L", "1 b": "13:10", "2 a": "9" };
  const days = [{ date: "a" }, { date: "b" }];
  expect(names(sortSchedule("start", people, days, (id, date) => cells[`${id} ${date}`] ?? ""))).toEqual(["WULAN", "CITRA", "ALYA"]);
  expect(names(sortSchedule("name-desc", people, days, () => ""))).toEqual(["WULAN", "CITRA", "ALYA"]);
});

it("mencari nama tanpa peduli huruf besar", () => {
  expect(matchesName("ALYA", " ly ")).toBe(true);
  expect(matchesName("ALYA", "x")).toBe(false);
});
