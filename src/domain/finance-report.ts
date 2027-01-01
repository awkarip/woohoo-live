/** Laporan keuangan yang lebih rinci dari satu angka laba: dari mana saldonya, dan bagaimana bulan-bulan sebelumnya. */
import { cashValue, netCash, sumCash } from "./finance";
import { buildProfitLoss, NO_GROUP, type ProfitLine, type ProfitLoss } from "./profit-loss";
import type { CashCategory, CashTransaction, CashType, Wallet, WalletTransfer } from "./types";
import { applyMovements, visibleWallets, type Balances } from "./wallet";

export interface MonthCash {
  month: string;
  cash: CashTransaction[];
}

/** Bulan kosong di awal dibuang, supaya tabelnya tidak penuh nol. Bulan terakhir selalu ada. */
export function trimEmptyMonths(months: MonthCash[]): MonthCash[] {
  const first = months.findIndex((m) => m.cash.length > 0);
  return first < 0 ? months.slice(-1) : months.slice(first);
}

export interface MonthResult {
  month: string;
  income: number;
  expense: number;
  profit: number;
  margin: number | null;
  /** Saldo di akhir bulan. null sebelum bulan saldo awal. */
  balance: number | null;
}

/** `closing` adalah saldo di akhir bulan terakhir. Saldo bulan sebelumnya dihitung mundur dari sana. */
export function monthlyResults(months: MonthCash[], categories: CashCategory[], closing: number | null, firstMonth: string | null): MonthResult[] {
  return months.map(({ month, cash }, i) => {
    const { income, expense, profit, margin } = buildProfitLoss(cash, [], categories);
    const later = months.slice(i + 1).reduce((sum, m) => sum + netCash(m.cash), 0);
    const isKnown = closing !== null && firstMonth !== null && month >= firstMonth;
    return { month, income: income.current, expense: expense.current, profit: profit.current, margin: margin.current, balance: isKnown ? closing - later : null };
  });
}

export interface MatrixLine {
  key: string;
  name: string;
  /** Satu angka per bulan, urut seperti masukannya. */
  values: number[];
}

export interface MatrixGroup extends MatrixLine {
  lines: MatrixLine[];
}

const addUp = (count: number, lines: MatrixLine[]) => Array.from({ length: count }, (_, i) => lines.reduce((sum, line) => sum + (line.values[i] ?? 0), 0));
const byTotal = (a: MatrixLine, b: MatrixLine) => addUp(b.values.length, [b]).reduce((s, v) => s + v, 0) - addUp(a.values.length, [a]).reduce((s, v) => s + v, 0) || a.name.localeCompare(b.name, "id");

/** Laba rugi beberapa bulan berdampingan, per kategori. */
export function profitMatrix(months: MonthCash[], categories: CashCategory[]) {
  const section = (type: CashType): { groups: MatrixGroup[]; total: number[] } => {
    const lines = categories
      .filter((c) => c.inProfitLoss)
      .map((c) => ({ key: `${type}-${c.id}`, name: c.name, group: c.groupName || NO_GROUP, values: months.map((m) => sumCash(m.cash.filter((t) => t.categoryId === c.id), type)) }))
      .filter((line) => line.values.some((value) => value !== 0));
    const groups = [...Map.groupBy(lines, (line) => line.group)].map(([name, members]): MatrixGroup => {
      const own = members.map(({ key, name: label, values }) => ({ key, name: label, values })).toSorted(byTotal);
      return { key: `${type}-${name}`, name, lines: own, values: addUp(months.length, own) };
    });
    return { groups: groups.toSorted(byTotal), total: addUp(months.length, groups) };
  };
  const income = section("income");
  const expense = section("expense");
  return { income, expense, profit: income.total.map((value, i) => value - (expense.total[i] ?? 0)) };
}

export interface BalanceBridge {
  opening: number;
  income: number;
  expense: number;
  /** Modal, pengambilan owner, kasbon. Masuk positif, keluar negatif. */
  excluded: ProfitLine[];
  /** Yang kategorinya tidak dikenal. Seharusnya selalu nol. */
  unknown: number;
  closing: number;
}

/** Menjelaskan kenapa saldo berubah. Semua barisnya dijumlahkan selalu sama dengan saldo akhir. */
export function balanceBridge(report: ProfitLoss, opening: number, closing: number): BalanceBridge {
  const excluded = report.excluded.filter((line) => line.current !== 0);
  const explained = opening + report.profit.current + excluded.reduce((sum, line) => sum + line.current, 0);
  return { opening, income: report.income.current, expense: report.expense.current, excluded, unknown: closing - explained, closing };
}

export interface WalletFlow {
  wallet: Wallet;
  opening: number;
  moneyIn: number;
  moneyOut: number;
  /** Transfer masuk dikurangi transfer keluar. */
  transfer: number;
  closing: number;
}

/** Pergerakan tiap rekening dalam sebulan. */
export function walletFlows(wallets: Wallet[], start: Balances, cash: CashTransaction[], transfers: WalletTransfer[]): WalletFlow[] {
  const end = applyMovements(start, cash, transfers);
  const moved = new Set([...cash.map((t) => t.walletId), ...transfers.flatMap((t) => [t.fromId, t.toId])]);
  const shown = visibleWallets(wallets, end);
  return wallets
    .filter((w) => shown.includes(w) || moved.has(w.id))
    .map((wallet) => {
      const own = cash.filter((t) => t.walletId === wallet.id);
      return {
        wallet,
        opening: start.get(wallet.id) ?? 0,
        moneyIn: sumCash(own, "income"),
        moneyOut: sumCash(own, "expense"),
        transfer: transfers.reduce((sum, t) => sum + (t.toId === wallet.id ? t.amount : 0) - (t.fromId === wallet.id ? t.amount : 0), 0),
        closing: end.get(wallet.id) ?? 0,
      };
    });
}

/** Pengeluaran yang belum ada foto notanya. */
export function missingReceipts(cash: CashTransaction[]): { count: number; amount: number } {
  const missing = cash.filter((t) => t.type === "expense" && !t.hasReceipt);
  return { count: missing.length, amount: missing.reduce((sum, t) => sum + cashValue(t), 0) };
}
