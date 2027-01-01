import { parseCell } from "@/domain/schedule";
import { sortByValue } from "@/domain/sort";

export const SCHEDULE_SORTS = [
  { value: "position", label: "Urut posisi" },
  { value: "name", label: "Nama A-Z" },
  { value: "name-desc", label: "Nama Z-A" },
  { value: "start", label: "Jam paling pagi" },
] as const;
export type ScheduleSort = (typeof SCHEDULE_SORTS)[number]["value"];

/** `people` sudah urut posisi. Jam dilihat dari hari pertama yang ada jamnya di minggu itu. */
export function sortSchedule<T extends { personId: string; name: string }>(sort: ScheduleSort, people: T[], days: { date: string }[], textOf: (personId: string, date: string) => string): T[] {
  if (sort === "position") return people;
  if (sort !== "start") return sortByValue(people, (p) => p.name, sort === "name" ? "asc" : "desc");
  const startOf = (person: T): number | null => {
    for (const { date } of days) {
      const cell = parseCell(textOf(person.personId, date));
      if (cell.ok && typeof cell.value === "object") return cell.value.startMin;
    }
    return null;
  };
  return sortByValue(people, startOf, "asc");
}
