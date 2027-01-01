import * as queries from "@/data/queries";
import { requireAccess, type Viewer } from "@/data/viewer";
import { comparableRange, shiftMonth, todayInJakarta } from "@/domain/calendar";
import { canSeeFinance } from "@/domain/finance";
import { readMonth, type RawParams } from "@/lib/search-params";

export type CashData = Awaited<ReturnType<typeof loadCash>>;

/** Data yang dipakai ketiga halaman kas. */
export async function loadCash(params: RawParams) {
  const viewer = await requireAccess("cash");
  const month = readMonth(params, await queries.getLatestMonth(viewer));
  const [cash, lastMonth, older, categories, wallets, accounts, isClosed] = await Promise.all([
    queries.listCashByMonth(viewer, month),
    queries.listCashByMonth(viewer, shiftMonth(month, -1)),
    queries.listCashByMonth(viewer, shiftMonth(month, -2)),
    queries.listCashCategories(viewer),
    queries.listWallets(viewer),
    queries.listAccounts(viewer),
    queries.isMonthClosed(viewer, month),
  ]);
  const today = todayInJakarta();
  const range = comparableRange(month, today, today);
  return {
    viewer,
    month,
    today,
    /** Masa pembanding di bulan lalu. */
    range,
    cash,
    previous: lastMonth.filter((t) => t.date <= range.to),
    /** Tiga bulan terakhir, untuk saran isian. */
    recent: [...older, ...lastMonth, ...cash],
    categories,
    wallets,
    accounts,
    isClosed,
    /** Manager tidak melihat kas sensitif, jadi totalnya tidak lengkap dan tidak ditampilkan. */
    showTotals: canSeeFinance(viewer.role),
  };
}

/** Tiga bulan sebelum yang sudah ada di `recent`. Hanya untuk grafik 6 bulan. */
export async function loadEarlier(viewer: Viewer, month: string) {
  const months = await Promise.all([-5, -4, -3].map((step) => queries.listCashByMonth(viewer, shiftMonth(month, step))));
  return months.flat();
}
