/** Saldo rekening dan buku kas. */
import { monthOf } from "./calendar";
import { cashValue, type OpeningBalance } from "./finance";
import type { CashTransaction, Wallet, WalletTransfer } from "./types";

/** Saldo per ID rekening. Kosong kalau saldo awal belum diisi atau pengguna tidak boleh melihatnya. */
export type Balances = ReadonlyMap<string, number>;

/** Saldo setelah kas dan transfer ini. Transfer tidak pernah mengubah jumlah semuanya. */
export function applyMovements(start: Balances, cash: CashTransaction[], transfers: WalletTransfer[]): Balances {
  const result = new Map(start);
  const add = (id: string, amount: number) => result.set(id, (result.get(id) ?? 0) + amount);
  for (const t of cash) add(t.walletId, t.type === "income" ? cashValue(t) : -cashValue(t));
  for (const t of transfers) {
    add(t.fromId, -t.amount);
    add(t.toId, t.amount);
  }
  return result;
}

/** Saldo di awal `month`. Saldo awal agensi ada di rekening utama. */
export function openingBalances(
  month: string,
  opening: OpeningBalance,
  wallets: Wallet[],
  cash: CashTransaction[],
  transfers: WalletTransfer[],
): Balances {
  if (month < opening.month) return new Map();
  const isEarlier = (row: { date: string }) => monthOf(row.date) >= opening.month && monthOf(row.date) < month;
  const start = new Map(wallets.map((w) => [w.id, w.isDefault ? opening.amount : 0]));
  return applyMovements(start, cash.filter(isEarlier), transfers.filter(isEarlier));
}

export const totalBalance = (balances: Balances): number => [...balances.values()].reduce((sum, value) => sum + value, 0);

export interface LedgerRow {
  key: string;
  date: string;
  code: string;
  title: string;
  /** Kosong untuk transfer. */
  categoryId: string | null;
  walletId: string;
  payee: string;
  reference: string;
  /** Positif berarti masuk. */
  amount: number;
  /** null kalau saldo awal belum diisi. */
  balance: number | null;
}

export interface Ledger {
  opening: number | null;
  /** Urut dari yang paling lama. */
  rows: LedgerRow[];
  moneyIn: number;
  moneyOut: number;
  closing: number | null;
}

interface LedgerInput {
  /** null berarti semua rekening. Transfer tidak ditampilkan, karena totalnya tidak berubah. */
  walletId: string | null;
  wallets: Wallet[];
  start: Balances;
  cash: CashTransaction[];
  transfers: WalletTransfer[];
}

export function buildLedger({ walletId, wallets, start, cash, transfers }: LedgerInput): Ledger {
  const nameOf = (id: string) => wallets.find((w) => w.id === id)?.name ?? "Tidak dikenal";
  const fromCash = cash
    .filter((t) => walletId === null || t.walletId === walletId)
    .map((t) => ({
      key: t.id,
      date: t.date,
      code: t.code,
      title: t.description,
      categoryId: t.categoryId,
      walletId: t.walletId,
      payee: t.payee,
      reference: t.reference,
      amount: t.type === "income" ? cashValue(t) : -cashValue(t),
    }));
  const fromTransfers = transfers
    .filter((t) => walletId !== null && (t.fromId === walletId || t.toId === walletId))
    .map((t) => ({
      key: t.id,
      date: t.date,
      code: t.code,
      title: t.toId === walletId ? `Transfer dari ${nameOf(t.fromId)}` : `Transfer ke ${nameOf(t.toId)}`,
      categoryId: null,
      walletId: walletId ?? "",
      payee: "",
      reference: t.note,
      amount: t.toId === walletId ? t.amount : -t.amount,
    }));

  const known = start.size > 0;
  const opening = !known ? null : walletId === null ? totalBalance(start) : (start.get(walletId) ?? 0);
  let running = opening ?? 0;
  const rows = [...fromCash, ...fromTransfers]
    .sort((a, b) => a.date.localeCompare(b.date) || a.code.localeCompare(b.code, "id", { numeric: true }))
    .map((row): LedgerRow => {
      running += row.amount;
      return { ...row, balance: known ? running : null };
    });
  return {
    opening,
    rows,
    moneyIn: rows.reduce((sum, r) => sum + Math.max(r.amount, 0), 0),
    moneyOut: rows.reduce((sum, r) => sum + Math.max(-r.amount, 0), 0),
    closing: known ? running : null,
  };
}

/** Rekening nonaktif tetap ditampilkan selama masih ada uangnya. */
export const visibleWallets = (wallets: Wallet[], balances: Balances): Wallet[] =>
  wallets.filter((w) => w.status === "AKTIF" || (balances.get(w.id) ?? 0) !== 0);
