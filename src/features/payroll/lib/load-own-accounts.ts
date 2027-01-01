import * as queries from "@/data/queries";
import type { Viewer } from "@/data/viewer";
import { revenueRupiah, sumCash } from "@/domain/finance";
import { hostCost } from "@/domain/host-result";
import { splitPayouts } from "@/domain/payout";
import { buildRecap, recapTotals } from "@/domain/recap";
import { loadPayroll } from "./load-payroll";

/** Uang dari akun yang dipegang agensi dan gaji host-nya, sebagai pembanding host luar. */
export async function loadOwnAccounts(viewer: Viewer, month: string) {
  const [sessions, rate, { rows }, payouts] = await Promise.all([
    queries.listSessionsByMonth(viewer, month),
    queries.getRate(viewer, month),
    loadPayroll(viewer, month),
    queries.listPayouts(viewer, month),
  ]);
  const { gifts, commissions } = splitPayouts(payouts);
  return {
    gifts: sumCash(gifts, "income"),
    /** Komisi agensi untuk semua host, termasuk host luar. */
    commission: sumCash(commissions, "income"),
    /** Perkiraan dari live. null kalau kurs belum ada. */
    revenue: rate === null ? null : revenueRupiah(recapTotals(buildRecap(sessions, "day")).usd, rate),
    pay: rows.reduce((sum, { amounts }) => sum + hostCost(amounts), 0),
  };
}

export type OwnAccounts = Awaited<ReturnType<typeof loadOwnAccounts>>;
