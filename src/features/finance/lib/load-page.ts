import { notFound } from "next/navigation";
import * as queries from "@/data/queries";
import { getViewer } from "@/data/viewer";
import { canSeeFinance } from "@/domain/finance";
import { readMonth, type RawParams } from "@/lib/search-params";
import { loadFinance } from "./load-finance";

/** Hak akses Keuangan diperiksa di sini, jadi halaman baru wajib memakainya. */
export async function openFinance() {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) notFound();
  return { viewer, latestMonth: await queries.getLatestMonth(viewer) };
}

/** Pembuka halaman Keuangan yang isinya per bulan. */
export async function loadFinancePage(params: RawParams) {
  const { viewer, latestMonth } = await openFinance();
  const month = readMonth(params, latestMonth);
  return { viewer, month, data: await loadFinance(viewer, month) };
}
