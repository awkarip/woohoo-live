/** Membaca kas supaya kelihatan ceritanya: uang lari ke mana, saldo bergerak ke mana, dan apa yang sering dicatat. */
import { cashValue, sumCash } from "./finance";
import type { CashCategory, CashTransaction, CashType, PayoutKind } from "./types";

export interface RankedCash {
  /** ID kategori. Kosong untuk gabungan kategori kecil. */
  key: string;
  name: string;
  current: number;
  previous: number;
}

type KeyOf = (t: CashTransaction) => string;

const totalsBy = (cash: CashTransaction[], keyOf: KeyOf): Map<string, number> => {
  const totals = new Map<string, number>();
  for (const t of cash) totals.set(keyOf(t), (totals.get(keyOf(t)) ?? 0) + cashValue(t));
  return totals;
};

/** Yang terbesar di atas. Sisanya digabung, jadi jumlahnya tetap sama dengan total. */
function rankBy(current: CashTransaction[], previous: CashTransaction[], keyOf: KeyOf, names: Map<string, string>, limit: number): RankedCash[] {
  const before = totalsBy(previous, keyOf);
  const all = [...totalsBy(current, keyOf)]
    .map(([key, amount]): RankedCash => ({ key, name: names.get(key) ?? "Tidak dikenal", current: amount, previous: before.get(key) ?? 0 }))
    .toSorted((a, b) => b.current - a.current || a.name.localeCompare(b.name, "id"));
  if (all.length <= limit) return all;
  const rest = all.slice(limit - 1);
  const sum = (pick: (row: RankedCash) => number) => rest.reduce((total, row) => total + pick(row), 0);
  return [...all.slice(0, limit - 1), { key: "", name: `${rest.length} kategori lain`, current: sum((r) => r.current), previous: sum((r) => r.previous) }];
}

const namesOf = (categories: CashCategory[]) => categories.map((c) => [c.id, c.name] as const);

export function rankCash(current: CashTransaction[], previous: CashTransaction[], categories: CashCategory[], type: CashType, limit: number): RankedCash[] {
  const pick = (cash: CashTransaction[]) => cash.filter((t) => t.type === type);
  return rankBy(pick(current), pick(previous), (t) => t.categoryId, new Map(namesOf(categories)), limit);
}

/** Asal uang masuk: jenis uang TikTok, atau kategorinya kalau bukan dari TikTok. */
export const incomeSource: KeyOf = (t) => t.payoutKind ?? t.categoryId;

export const incomeSourceNames = (categories: CashCategory[], payoutNames: Record<PayoutKind, string>): Map<string, string> =>
  new Map([...Object.entries(payoutNames), ...namesOf(categories)]);

/** Uang masuk per asal. Tidak ada yang digabung, supaya semuanya bisa dipilih. */
export function rankIncome(current: CashTransaction[], previous: CashTransaction[], names: Map<string, string>): RankedCash[] {
  const pick = (cash: CashTransaction[]) => cash.filter((t) => t.type === "income");
  return rankBy(pick(current), pick(previous), incomeSource, names, Infinity);
}

export interface CashDay {
  date: string;
  transactions: CashTransaction[];
  income: number;
  expense: number;
}

/** Hari terbaru di atas, dan yang terakhir dicatat di atas. */
export function groupCashByDay(cash: CashTransaction[]): CashDay[] {
  return [...Map.groupBy(cash, (t) => t.date)]
    .toSorted(([a], [b]) => b.localeCompare(a))
    .map(([date, list]) => ({
      date,
      transactions: list.toSorted((a, b) => b.code.localeCompare(a.code, "id", { numeric: true })),
      income: sumCash(list, "income"),
      expense: sumCash(list, "expense"),
    }));
}

/** Transaksi yang pernah dicatat, untuk mengisi form otomatis. */
export interface CashSuggestion {
  description: string;
  type: CashType;
  categoryId: string;
  walletId: string;
  payee: string;
  /** Jumlah terakhir. Hanya contoh, tidak diisikan. */
  amount: number;
  count: number;
}

/** Kasbon, modal, dan pencairan punya formnya sendiri, jadi tidak disarankan di sini. */
const isOrdinary = (t: CashTransaction) => !t.debtId && !t.investorId && !t.payoutMonth;

export function suggestCash(cash: CashTransaction[]): CashSuggestion[] {
  const found = new Map<string, CashSuggestion>();
  for (const t of cash.filter(isOrdinary).toSorted((a, b) => a.date.localeCompare(b.date))) {
    const key = `${t.type}|${t.description.trim().toLowerCase()}`;
    const { type, categoryId, walletId, payee } = t;
    const count = (found.get(key)?.count ?? 0) + 1;
    found.set(key, { description: t.description.trim(), type, categoryId, walletId, payee, amount: cashValue(t), count });
  }
  return [...found.values()].toSorted((a, b) => b.count - a.count || a.description.localeCompare(b.description, "id"));
}

/** Yang awalannya cocok didahulukan. */
export function matchSuggestions(suggestions: CashSuggestion[], type: CashType, text: string, limit: number): CashSuggestion[] {
  const query = text.trim().toLowerCase();
  const position = (s: CashSuggestion) => s.description.toLowerCase().indexOf(query);
  return suggestions
    .filter((s) => s.type === type && position(s) >= 0)
    .toSorted((a, b) => Number(position(a) > 0) - Number(position(b) > 0))
    .slice(0, limit);
}
