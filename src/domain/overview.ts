import { dateRange } from "./calendar";
import { cashValue, netCash, revenueRupiah, sumCash } from "./finance";
import { buildRecap, recapTotals, type RecapTotals } from "./recap";
import { incompleteReason } from "./session";
import type { CashTransaction, LiveSession } from "./types";

export interface OverviewInput {
  month: string;
  lastSevenDays: boolean;
  sessions: LiveSession[];
  cash: CashTransaction[];
  rate: number | null;
  openingBalance: number | null;
}

export interface TrendPoint {
  date: string;
  coins: number;
  /** null kalau kurs belum ada */
  revenue: number | null;
  expense: number;
}

export interface Overview {
  from: string;
  to: string;
  /** Sesi di periode yang dipilih. */
  sessions: LiveSession[];
  totals: RecapTotals;
  /** null kalau kurs belum ada, supaya tidak terbaca sebagai omzet nol. */
  revenue: number | null;
  income: number;
  expense: number;
  openingBalance: number | null;
  /** Saldo akhir sebulan penuh, tidak ikut pilihan 7 hari. */
  closingBalance: number | null;
  trend: TrendPoint[];
  /** Data belum lengkap sebulan penuh, terbaru di atas. */
  incomplete: { session: LiveSession; reason: string }[];
}

export function buildOverview(input: OverviewInput): Overview {
  const { month, rate } = input;
  const to = [...input.sessions, ...input.cash].reduce((max, row) => (row.date > max ? row.date : max), `${month}-01`);
  const firstDay = input.lastSevenDays ? Math.max(1, Number(to.slice(8)) - 6) : 1;
  const from = `${month}-${String(firstDay).padStart(2, "0")}`;

  const sessions = input.sessions.filter((s) => s.date >= from);
  const cash = input.cash.filter((t) => t.date >= from);
  const days = buildRecap(sessions, "day");
  const totals = recapTotals(days);
  const byDay = new Map(days.map((day) => [day.key, day]));
  const toRevenue = (usd: number) => (rate === null ? null : revenueRupiah(usd, rate));
  const expenseOn = (date: string) =>
    cash.reduce((sum, t) => (t.date === date && t.type === "expense" ? sum + cashValue(t) : sum), 0);

  return {
    from,
    to,
    sessions,
    totals,
    revenue: toRevenue(totals.usd),
    income: sumCash(cash, "income"),
    expense: sumCash(cash, "expense"),
    openingBalance: input.openingBalance,
    closingBalance: input.openingBalance === null ? null : input.openingBalance + netCash(input.cash),
    trend: dateRange(from, to).map((date) => ({
      date,
      coins: byDay.get(date)?.coins ?? 0,
      revenue: toRevenue(byDay.get(date)?.usd ?? 0),
      expense: expenseOn(date),
    })),
    incomplete: input.sessions
      .flatMap((session) => {
        const reason = incompleteReason(session);
        return reason ? [{ session, reason }] : [];
      })
      .sort((a, b) => b.session.date.localeCompare(a.session.date)),
  };
}
