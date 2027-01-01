import { sortByValue } from "@/domain/sort";
import { DIVISION_ORDER } from "@/domain/staff";
import type { SortDirection } from "@/lib/search-params";

interface Listed {
  name: string;
  division: string;
}

/** Per divisi dengan urutan tetap, dan di dalamnya urut nama. Divisi yang kosong tidak ikut. */
export function groupPeople<T extends Listed>(people: T[]): T[][] {
  const byDivision = Map.groupBy(people, (p) => p.division);
  return DIVISION_ORDER.flatMap((division) => {
    const members = byDivision.get(division);
    return members ? [sortByValue(members, (p) => p.name, "asc")] : [];
  });
}

/** Urut Posisi tetap per divisi. Urutan lain mencampur semua divisi jadi satu kelompok. */
export function sortPeople<T extends Listed>(people: T[], valueOf: ((person: T) => string | number | null) | null, direction: SortDirection): T[][] {
  if (valueOf) return [sortByValue(people, valueOf, direction)];
  const groups = groupPeople(people);
  return direction === "asc" ? groups : groups.toReversed();
}

export const matchesName = (name: string, query: string): boolean => name.toLowerCase().includes(query.trim().toLowerCase());
