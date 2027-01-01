import * as queries from "@/data/queries";
import type { Viewer } from "@/data/viewer";
import { shiftMonth } from "@/domain/calendar";
import { revenueRupiah } from "@/domain/finance";
import { buildProfitLoss } from "@/domain/profit-loss";
import { buildRecap, recapTotals } from "@/domain/recap";
import { applyMovements } from "@/domain/wallet";

/** Semua data satu bulan untuk halaman Keuangan dan file Excel-nya, supaya angkanya pasti sama. */
export async function loadFinance(viewer: Viewer, month: string) {
  const [cash, previousCash, categories, wallets, transfers, start, sessions, rate] = await Promise.all([
    queries.listCashByMonth(viewer, month),
    queries.listCashByMonth(viewer, shiftMonth(month, -1)),
    queries.listCashCategories(viewer),
    queries.listWallets(viewer),
    queries.listTransfersByMonth(viewer, month),
    queries.getWalletBalances(viewer, month),
    queries.listSessionsByMonth(viewer, month),
    queries.getRate(viewer, month),
  ]);
  return {
    month,
    cash,
    categories,
    wallets,
    transfers,
    /** Saldo awal bulan per rekening. */
    start,
    /** Saldo akhir bulan per rekening. Kosong kalau saldo awal belum diisi. */
    end: start.size === 0 ? start : applyMovements(start, cash, transfers),
    report: buildProfitLoss(cash, previousCash, categories),
    /** Perkiraan omzet dari USD. null kalau kurs belum ada. */
    estimatedRevenue: rate === null ? null : revenueRupiah(recapTotals(buildRecap(sessions, "day")).usd, rate),
  };
}

export type FinanceData = Awaited<ReturnType<typeof loadFinance>>;
