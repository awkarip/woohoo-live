/**
 * Bulan saat kursnya berubah, terbaru di atas. Bulan yang kursnya sama dengan sebelumnya tidak ikut,
 * karena bulan tanpa kurs memakai kurs terakhir sebelumnya.
 */
export function rateChanges<T extends { month: string; rate: number }>(rates: T[]): T[] {
  const oldestFirst = rates.toSorted((a, b) => a.month.localeCompare(b.month));
  return oldestFirst.filter((row, i) => row.rate !== oldestFirst[i - 1]?.rate).toReversed();
}
