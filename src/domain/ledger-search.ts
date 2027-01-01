import { matchesQuery } from "./cash-search";
import type { LedgerRow } from "./wallet";

export const LEDGER_KINDS = ["all", "in", "out", "transfer"] as const;
export type LedgerKind = (typeof LEDGER_KINDS)[number];

const isKind = (row: LedgerRow, kind: LedgerKind) =>
  kind === "all" || (kind === "transfer" ? row.categoryId === null : row.categoryId !== null && row.amount > 0 === (kind === "in"));

/** Menyaring buku kas. Saldo tiap baris tetap saldo sebenarnya, bukan dihitung ulang dari yang tampil. */
export const searchLedger = (rows: LedgerRow[], kind: LedgerKind, query: string, categoryNames: Map<string, string>): LedgerRow[] =>
  rows.filter((row) => isKind(row, kind) && matchesQuery([row.code, row.title, row.payee, row.reference, categoryNames.get(row.categoryId ?? "")], Math.abs(row.amount), query));
