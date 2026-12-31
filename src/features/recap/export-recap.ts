import type { NextRequest } from "next/server";
import * as queries from "@/data/queries";
import { getViewer } from "@/data/viewer";
import { buildExcel, excelResponse } from "@/lib/excel";
import { readMonth } from "@/lib/search-params";
import { recapSheets } from "./lib/recap-sheets";

export async function exportRecap(request: NextRequest): Promise<Response> {
  const viewer = await getViewer();
  const month = readMonth(Object.fromEntries(request.nextUrl.searchParams), await queries.getLatestMonth(viewer));
  const [sessions, hosts, accounts, rate] = await Promise.all([
    queries.listSessionsByMonth(viewer, month),
    queries.listHosts(viewer),
    queries.listAccounts(viewer),
    queries.getRate(viewer, month),
  ]);
  const sheets = recapSheets({
    sessions,
    rate,
    hostNames: new Map(hosts.map((h) => [h.id, h.name])),
    usernames: new Map(accounts.map((a) => [a.id, a.username])),
  });
  return excelResponse(await buildExcel(sheets), `rekap-${month}.xlsx`);
}
