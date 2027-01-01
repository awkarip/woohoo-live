import * as queries from "@/data/queries";
import type { Viewer } from "@/data/viewer";
import { shiftMonth, todayInJakarta } from "@/domain/calendar";
import { debtTotals, sortDebts } from "@/domain/debt";
import { buildAccountPayouts, buildPayoutRows, saweriaStatus, splitCommission, splitPayouts } from "@/domain/payout";
import { rateForMonth, sumCash, type RatesByMonth } from "@/domain/finance";
import type { Debt } from "@/domain/types";

const PAYOUT_MONTHS = 6;

/** Piutang, hutang, dan kasbon. Sisanya posisi sekarang, bukan posisi di akhir `month`. */
export async function loadDebts(viewer: Viewer, month: string) {
  const [debts, hosts, staff] = await Promise.all([
    queries.listDebts(viewer, `${month}-01`),
    queries.listHosts(viewer),
    queries.listStaff(viewer),
  ]);
  const names = new Map([...hosts, ...staff].map((p) => [p.id, p.name]));
  const today = todayInJakarta();
  return {
    month,
    today,
    hosts,
    staff,
    debts: sortDebts(debts),
    totals: debtTotals(debts, today),
    nameOf: (debt: Debt) => debt.party || names.get(debt.hostId ?? debt.staffId ?? "") || "Tidak dikenal",
  };
}

/** `month` di sini adalah bulan live. */
export async function loadPayouts(viewer: Viewer, month: string) {
  const [totals, payouts, rates, accounts, sessions, slips, payslips] = await Promise.all([
    queries.listPayoutTotals(viewer, shiftMonth(month, 1 - PAYOUT_MONTHS), month),
    queries.listPayouts(viewer, month),
    queries.listRates(viewer),
    queries.listAccounts(viewer),
    queries.listSessionsByMonth(viewer, month),
    queries.listPartnerSlips(viewer, month),
    queries.listPayslips(viewer, month),
  ]);
  const byMonth: RatesByMonth = Object.fromEntries(rates.map((r) => [r.month, r.rate]));
  const { gifts, sosbuzz, commissions } = splitPayouts(payouts);
  const outside = slips.filter((s) => s.kind === "creator").map((s) => s.input.commission);
  return {
    month,
    gifts,
    sosbuzz,
    saweria: saweriaStatus(payslips.map((p) => p.input.saweria), sosbuzz),
    commissions,
    commission: splitCommission(sumCash(commissions, "income"), outside),
    accounts,
    byAccount: buildAccountPayouts(sessions, gifts, accounts, rateForMonth(byMonth, month)),
    rows: buildPayoutRows(month, PAYOUT_MONTHS, totals, byMonth),
  };
}

export type DebtData = Awaited<ReturnType<typeof loadDebts>>;
export type PayoutData = Awaited<ReturnType<typeof loadPayouts>>;
