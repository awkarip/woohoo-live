import * as queries from "@/data/queries";
import type { Viewer } from "@/data/viewer";
import { monthOf } from "@/domain/calendar";
import { rateForMonth, revenueRupiah } from "@/domain/finance";
import { balanceMonth, isWithin, monthsIn, previousSpan, type Period } from "@/domain/period";
import { incomeStatement } from "@/domain/income-statement";
import { buildProfitLoss } from "@/domain/profit-loss";
import { buildRecap, recapTotals } from "@/domain/recap";
import { applyMovements } from "@/domain/wallet";

/** Lebih dari ini, data live-nya terlalu banyak untuk sekadar perkiraan omzet. */
const ESTIMATE_MONTHS = 2;

/** Kas di satu periode bebas, dengan saldo tepat sebelum dan sesudahnya. */
export async function loadSummary(viewer: Viewer, period: Period, today: string) {
  const comparison = previousSpan(period, today);
  const months = monthsIn(period);
  const firstMonth = monthOf(period.from);
  const needsEstimate = months.length <= ESTIMATE_MONTHS;
  const [cashLists, transferLists, categories, wallets, recorded, accounts, sessionLists, rates] = await Promise.all([
    Promise.all(monthsIn({ from: comparison.from, to: period.to }).map((m) => queries.listCashByMonth(viewer, m))),
    Promise.all(months.map((m) => queries.listTransfersByMonth(viewer, m))),
    queries.listCashCategories(viewer),
    queries.listWallets(viewer),
    queries.getFirstBalance(viewer),
    queries.listAccounts(viewer),
    Promise.all(needsEstimate ? months.map((m) => queries.listSessionsByMonth(viewer, m)) : []),
    queries.listRates(viewer),
  ]);
  const allCash = cashLists.flat();
  const allTransfers = transferLists.flat();
  const cash = allCash.filter((t) => isWithin(period, t.date));
  const transfers = allTransfers.filter((t) => isWithin(period, t.date));
  const previousCash = allCash.filter((t) => isWithin(comparison, t.date));
  const openingMonth = balanceMonth(period, recorded?.month ?? null, cash);
  const opening = openingMonth === null ? new Map<string, number>() : await queries.getWalletBalances(viewer, openingMonth);
  // Saldo dari database adalah saldo di tanggal 1, jadi ditambah kas sebelum periodenya mulai.
  const isEarlier = (row: { date: string }) => monthOf(row.date) === firstMonth && row.date < period.from;
  const start = opening.size === 0 ? opening : applyMovements(opening, allCash.filter(isEarlier), allTransfers.filter(isEarlier));
  const byMonth = Object.fromEntries(rates.map((r) => [r.month, r.rate]));
  const estimates = sessionLists.map((list, i) => {
    const rate = rateForMonth(byMonth, months[i] ?? firstMonth);
    return rate === null ? null : revenueRupiah(recapTotals(buildRecap(list.filter((s) => isWithin(period, s.date)), "day")).usd, rate);
  });
  const report = buildProfitLoss(cash, previousCash, categories);
  return {
    period,
    comparison,
    today,
    /** Bulan terakhir di periode ini, untuk tautan ke halaman bulanan. */
    month: monthOf(period.to),
    cash,
    previousCash,
    transfers,
    categories,
    wallets,
    accounts,
    start,
    end: start.size === 0 ? start : applyMovements(start, cash, transfers),
    report,
    statement: incomeStatement(report, cash, previousCash, categories),
    /** Perkiraan omzet dari USD. null kalau kurs belum ada atau periodenya terlalu panjang. */
    estimatedRevenue: estimates.reduce<number | null>((sum, value) => (sum === null || value === null ? null : sum + value), needsEstimate ? 0 : null),
  };
}

export type SummaryData = Awaited<ReturnType<typeof loadSummary>>;
