/** Tahun yang ada datanya, terbaru di depan. Bulannya ditulis yyyy-mm. */
export function backupYears(first: string, latest: string): string[] {
  const [start, end] = [first, latest].map((month) => Number(month.slice(0, 4))).toSorted((a, b) => a - b);
  if (!start || !end) return [];
  return Array.from({ length: end - start + 1 }, (_, i) => String(end - i));
}
