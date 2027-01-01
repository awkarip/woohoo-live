import type { NextRequest } from "next/server";
import * as queries from "@/data/queries";
import { requireAccess } from "@/data/viewer";
import { shiftMonth } from "@/domain/calendar";
import { buildExcel, excelResponse } from "@/lib/excel";
import { readMonth } from "@/lib/search-params";
import { recapSheets } from "./lib/recap-sheets";

export async function exportRecap(request: NextRequest): Promise<Response> {
  const viewer = await requireAccess("live");
  const month = readMonth(Object.fromEntries(request.nextUrl.searchParams), await queries.getLatestMonth(viewer));
  const previousMonth = shiftMonth(month, -1);
  const [sessions, previous, hosts, accounts, rate] = await Promise.all([
    queries.listSessionsByMonth(viewer, month),
    queries.listSessionsByMonth(viewer, previousMonth),
    queries.listHosts(viewer),
    queries.listAccounts(viewer),
    queries.getRate(viewer, month),
  ]);
  const sheets = recapSheets({
    sessions,
    previous,
    previousMonth,
    rate,
    hostNames: new Map(hosts.map((h) => [h.id, h.name])),
    usernames: new Map(accounts.map((a) => [a.id, a.username])),
  });
  return excelResponse(await buildExcel(sheets), `rekap-${month}.xlsx`);
}
