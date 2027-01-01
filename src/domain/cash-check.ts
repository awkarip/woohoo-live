/** Catatan kas yang membuat laporan kurang bisa dipercaya. Hanya menandai, tidak mengubah apa pun. */
import { nameKey } from "./expense";
import { cashValue } from "./finance";
import type { CashCategory, CashTransaction } from "./types";

/**
 * source = uang masuk tanpa asal, type = jenisnya beda dengan kategorinya,
 * duplicate = isinya sama persis dengan catatan lain di hari itu, zero = nominalnya kosong.
 */
export const CASH_ISSUES = ["source", "type", "duplicate", "zero"] as const;
export type CashIssue = (typeof CASH_ISSUES)[number];

/** Nomor bukti dan pengirim ikut dibandingkan, jadi mengisi salah satunya cukup untuk membedakan dua transaksi asli. */
const sameKey = (t: CashTransaction) =>
  [t.date, t.type, cashValue(t), t.walletId, t.categoryId, t.payoutAccountId ?? "", nameKey(t.description), nameKey(t.payee), nameKey(t.reference)].join("|");

/** Masalah per ID transaksi. Yang tidak bermasalah tidak ada di hasilnya. */
export function checkCash(cash: CashTransaction[], categories: CashCategory[]): Map<string, CashIssue[]> {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const copies = Map.groupBy(cash, sameKey);
  const found = new Map<string, CashIssue[]>();
  for (const t of cash) {
    const category = byId.get(t.categoryId);
    const isEmpty = cashValue(t) === 0;
    const isMismatched = category !== undefined && category.type !== t.type;
    // Modal dan pinjaman bukan pendapatan, jadi asalnya tidak memengaruhi laporan.
    const needsSource = t.type === "income" && !isMismatched && category?.inProfitLoss === true && !t.payoutKind && t.payee.trim() === "";
    const flags: Record<CashIssue, boolean> = {
      source: needsSource,
      type: isMismatched,
      duplicate: !isEmpty && (copies.get(sameKey(t))?.length ?? 0) > 1,
      zero: isEmpty,
    };
    const issues = CASH_ISSUES.filter((issue) => flags[issue]);
    if (issues.length > 0) found.set(t.id, issues);
  }
  return found;
}

export interface CashIssueTotal {
  issue: CashIssue;
  count: number;
  amount: number;
}

/** Jumlah per masalah. Satu transaksi bisa punya lebih dari satu masalah, jadi jangan dijumlahkan. */
export function countCashIssues(cash: CashTransaction[], issues: Map<string, CashIssue[]>): CashIssueTotal[] {
  return CASH_ISSUES.flatMap((issue) => {
    const rows = cash.filter((t) => issues.get(t.id)?.includes(issue));
    return rows.length === 0 ? [] : [{ issue, count: rows.length, amount: rows.reduce((sum, t) => sum + cashValue(t), 0) }];
  });
}
