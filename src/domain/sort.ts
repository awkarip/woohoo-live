/** Urut menurut satu nilai. Yang kosong selalu di bawah, dan yang nilainya sama urut nama. */
export function sortByValue<T extends { name: string }>(items: T[], valueOf: (item: T) => string | number | null, direction: "asc" | "desc"): T[] {
  const sign = direction === "asc" ? 1 : -1;
  const byName = (a: T, b: T) => a.name.localeCompare(b.name, "id", { numeric: true });
  return items.toSorted((a, b) => {
    const [x, y] = [valueOf(a), valueOf(b)];
    if (x === null || y === null) return x === y ? byName(a, b) : x === null ? 1 : -1;
    const order = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "id", { numeric: true });
    return sign * order || byName(a, b);
  });
}

/** Dua nama bertukar tempat di daftar. */
export const swapIds = (ids: string[], a: string, b: string): string[] => ids.map((id) => (id === a ? b : id === b ? a : id));
