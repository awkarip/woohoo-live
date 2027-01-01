import * as queries from "@/data/queries";
import type { Viewer } from "@/data/viewer";
import { monthOf } from "@/domain/calendar";
import { netCash, rateForMonth } from "@/domain/finance";
import { buildOverview, chartSpan, spanToLoad } from "@/domain/overview";
import { balanceMonth, monthsIn, type Period } from "@/domain/period";

/** Angka Beranda di satu periode. Saldonya null untuk yang bukan owner. */
export async function loadOverview(viewer: Viewer, period: Period, today: string) {
  const months = monthsIn(spanToLoad(period, today));
  const [sessionLists, cashLists, rates, recorded] = await Promise.all([
    Promise.all(months.map((m) => queries.listSessionsByMonth(viewer, m))),
    Promise.all(months.map((m) => queries.listCashByMonth(viewer, m))),
    queries.listRates(viewer),
    queries.getFirstBalance(viewer),
  ]);
  const cash = cashLists.flat();
  const chart = chartSpan(period);
  const openingMonth = balanceMonth(chart, recorded?.month ?? null, cash);
  const monthStart = openingMonth === null ? null : await queries.getOpeningBalance(viewer, openingMonth);
  // Saldo dari database adalah saldo di tanggal 1, jadi ditambah kas sebelum grafiknya mulai.
  const earlier = cash.filter((t) => monthOf(t.date) === openingMonth && t.date < chart.from);
  const byMonth = Object.fromEntries(rates.map((r) => [r.month, r.rate]));
  return buildOverview({
    period,
    sessions: sessionLists.flat(),
    cash,
    rateOf: (month) => rateForMonth(byMonth, month),
    opening: monthStart === null ? null : monthStart + netCash(earlier),
    today,
  });
}
