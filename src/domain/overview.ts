import { comparableRange, daysInMonth, monthOf, shiftDate, shiftMonth } from "./calendar";
import { netCash, revenueRupiah, sumCash } from "./finance";
import { bucketSize, flowBuckets, isWithin, previousSpan, spanDays, splitSpan, type DateSpan, type FlowBucket, type Period } from "./period";
import { buildRecap, recapTotals, type RecapTotals, type RecapView } from "./recap";
import { incompleteReason, sessionUsdProblem } from "./session";
import type { CashTransaction, LiveSession } from "./types";

/** Satu hari tidak bisa jadi grafik, jadi grafiknya memakai seminggu sampai hari itu. */
export const chartSpan = ({ kind, from, to }: Period): DateSpan => ({ from: kind === "day" ? shiftDate(to, -6) : from, to });

/** Bulan yang harus dibaca untuk periode, grafik, dan pembandingnya. */
export function spanToLoad(period: Period, today: string): DateSpan {
  const starts = [previousSpan(period, today).from, chartSpan(period).from];
  return { from: starts.toSorted()[0] ?? period.from, to: period.to };
}

export interface OverviewInput {
  period: Period;
  /** Semua data di `spanToLoad`. */
  sessions: LiveSession[];
  cash: CashTransaction[];
  /** Kurs yang berlaku di satu bulan. null kalau belum ada. */
  rateOf: (month: string) => number | null;
  /** Saldo tepat sebelum grafiknya mulai. null kalau belum bisa dihitung. */
  opening: number | null;
  today: string;
}

export interface TrendPoint extends DateSpan {
  coins: number;
  /** Host dengan koin terbanyak di potongan ini. */
  topHostId: string | null;
}

/** Masa sebelumnya yang panjangnya setara, supaya bulan yang belum selesai tidak dibandingkan dengan sebulan penuh. */
export interface Comparison extends DateSpan {
  sessions: LiveSession[];
  cash: CashTransaction[];
  coins: number;
  income: number;
  expense: number;
}

export interface Overview {
  period: Period;
  chart: DateSpan;
  /** Sesi dan kas di periode yang dipilih. */
  sessions: LiveSession[];
  cash: CashTransaction[];
  totals: RecapTotals;
  /** null kalau kurs belum ada, supaya tidak terbaca sebagai omzet nol. */
  revenue: number | null;
  income: number;
  expense: number;
  /** Semua potongan di sumbu grafik. `trend` dan `balance` berhenti di data terakhir. */
  spans: DateSpan[];
  trend: TrendPoint[];
  /** null kalau saldo awal belum bisa dihitung. */
  balance: FlowBucket[] | null;
  /** Saldo di akhir grafik. Tetap ada walaupun belum ada transaksinya. */
  endBalance: number | null;
  /** Rata-rata koin per hari di masa pembanding. null kalau grafiknya bukan per hari. */
  averageCoins: number | null;
  comparison: Comparison;
}

const coinsOf = (sessions: LiveSession[]): number => recapTotals(buildRecap(sessions, "day")).coins;
const coinsBy = (sessions: LiveSession[], view: RecapView): Map<string, number> => new Map(buildRecap(sessions, view).map((row) => [row.key, row.coins]));
const within = <T extends { date: string }>(rows: T[], span: DateSpan): T[] => rows.filter((row) => isWithin(span, row.date));

function topHost(sessions: LiveSession[]): string | null {
  const best = buildRecap(sessions, "host").reduce((top, row) => (row.coins > top.coins ? row : top), { key: "", coins: 0 });
  return best.key || null;
}

/** Jumlah per bulan, karena kursnya bisa berbeda. */
function revenueOf(sessions: LiveSession[], rateOf: OverviewInput["rateOf"], fallbackMonth: string): number | null {
  const byMonth = Map.groupBy(sessions, (s) => monthOf(s.date));
  if (byMonth.size === 0) return rateOf(fallbackMonth) === null ? null : 0;
  return [...byMonth].reduce<number | null>((sum, [month, list]) => {
    const rate = rateOf(month);
    return sum === null || rate === null ? null : sum + revenueRupiah(recapTotals(buildRecap(list, "day")).usd, rate);
  }, 0);
}

export function buildOverview({ period, sessions, cash, rateOf, opening, today }: OverviewInput): Overview {
  const chart = chartSpan(period);
  const own = { sessions: within(sessions, period), cash: within(cash, period) };
  const charted = { sessions: within(sessions, chart), cash: within(cash, chart) };
  const lastUsed = [...charted.sessions, ...charted.cash].reduce((max, row) => (row.date > max ? row.date : max), "");

  // Bulan berjalan dibandingkan sampai tanggal terakhir yang ada datanya, bukan sampai hari ini.
  const span = period.kind === "month" ? comparableRange(monthOf(period.from), lastUsed || period.from, today) : previousSpan(period, today);
  const before = { sessions: within(sessions, span), cash: within(cash, span) };
  const previousMonth = shiftMonth(monthOf(period.from), -1);
  const isDaily = bucketSize(chart) === "day" && period.kind !== "day";
  // Untuk sebulan, dari seluruh bulan sebelumnya supaya tanggal muda tidak bergantung ke satu hari.
  const average =
    period.kind === "month" ? coinsOf(sessions.filter((s) => monthOf(s.date) === previousMonth)) / daysInMonth(previousMonth) : coinsOf(before.sessions) / spanDays(span);

  const spans = splitSpan(chart);
  const used = spans.filter((s) => s.from <= lastUsed);
  const totals = recapTotals(buildRecap(own.sessions, "day"));
  return {
    period,
    chart,
    ...own,
    totals,
    revenue: revenueOf(own.sessions, rateOf, monthOf(period.to)),
    income: sumCash(own.cash, "income"),
    expense: sumCash(own.cash, "expense"),
    spans,
    trend: used.map((s) => {
      const list = within(charted.sessions, s);
      return { ...s, coins: coinsOf(list), topHostId: topHost(list) };
    }),
    balance: opening === null ? null : flowBuckets(used, charted.cash, opening),
    endBalance: opening === null ? null : opening + netCash(charted.cash),
    averageCoins: isDaily ? average : null,
    comparison: { ...span, ...before, coins: coinsOf(before.sessions), income: sumCash(before.cash, "income"), expense: sumCash(before.cash, "expense") },
  };
}

export interface TopRow {
  /** ID host atau akun. Kosong berarti tanpa akun. */
  key: string;
  coins: number;
  previous: number;
}

/** Koin terbanyak di atas, dengan pembandingnya. */
export function topByCoins({ sessions, comparison }: Overview, view: Exclude<RecapView, "day">, limit: number): TopRow[] {
  const before = coinsBy(comparison.sessions, view);
  return [...coinsBy(sessions, view)]
    .filter(([, coins]) => coins > 0)
    .toSorted((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([key, coins]) => ({ key, coins, previous: before.get(key) ?? 0 }));
}

/** Gerak koin untuk grafik kecil, satu angka per potongan. */
export function coinMoves(sessions: LiveSession[], view: Exclude<RecapView, "day">, spans: DateSpan[]): (key: string) => number[] {
  const moves = spans.map((span) => coinsBy(within(sessions, span), view));
  return (key) => moves.map((coins) => coins.get(key) ?? 0);
}

/** Host yang koinnya paling naik dan paling turun dibanding masa sebelumnya. null kalau belum ada pembandingnya. */
export function hostMovers({ sessions, comparison }: Overview, isShown: (hostId: string) => boolean, limit: number): { up: TopRow[]; down: TopRow[] } | null {
  if (comparison.coins === 0) return null;
  const [now, before] = [coinsBy(sessions, "host"), coinsBy(comparison.sessions, "host")];
  const rows = [...new Set([...now.keys(), ...before.keys()])]
    .filter(isShown)
    .map((key): TopRow => ({ key, coins: now.get(key) ?? 0, previous: before.get(key) ?? 0 }))
    .toSorted((a, b) => b.coins - b.previous - (a.coins - a.previous) || a.key.localeCompare(b.key));
  return {
    up: rows.filter((r) => r.coins > r.previous).slice(0, limit),
    down: rows.filter((r) => r.coins < r.previous).toReversed().slice(0, limit),
  };
}

export interface IncompleteGroup {
  reason: string;
  count: number;
  /** Terbaru di atas. */
  dates: { date: string; count: number }[];
}

function problemOf(session: LiveSession): string | null {
  const missing = incompleteReason(session);
  if (missing) return missing;
  if (session.review?.result === "rejected") return "Ditolak, perlu diperbaiki";
  // USD yang janggal hilang dari daftar setelah owner menyetujuinya.
  return session.review?.result !== "approved" && sessionUsdProblem(session) ? "USD tidak wajar" : null;
}

/** Data live yang belum lengkap, dikelompokkan per masalah supaya daftarnya pendek. Terbanyak di atas. */
export function groupIncomplete(sessions: LiveSession[]): IncompleteGroup[] {
  const found = sessions.flatMap((session) => {
    const reason = problemOf(session);
    return reason ? [{ reason, date: session.date }] : [];
  });
  return [...Map.groupBy(found, (f) => f.reason)]
    .map(([reason, list]) => ({
      reason,
      count: list.length,
      dates: [...Map.groupBy(list, (f) => f.date)].map(([date, rows]) => ({ date, count: rows.length })).toSorted((a, b) => b.date.localeCompare(a.date)),
    }))
    .toSorted((a, b) => b.count - a.count || a.reason.localeCompare(b.reason));
}
