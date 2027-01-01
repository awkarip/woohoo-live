import { shiftMonth } from "@/domain/calendar";
import { buildAgentRows, buildCreatorRows } from "@/domain/creator";
import * as queries from "./queries";
import type { Viewer } from "./viewer";

/** Host luar dan sub agent di satu bulan. Dipakai halaman, tutup buku, dan Server Action, supaya bonusnya pasti sama. */
export async function loadPartners(viewer: Viewer, month: string) {
  const [allCreators, allAgents, slips, previousSlips, rules] = await Promise.all([
    queries.listCreators(viewer),
    queries.listAgents(viewer),
    queries.listPartnerSlips(viewer, month),
    queries.listPartnerSlips(viewer, shiftMonth(month, -1)),
    queries.getBonusRules(viewer),
  ]);
  const creators = buildCreatorRows({ creators: allCreators, agents: allAgents, slips, previousSlips, rules });
  return { rules, allCreators, allAgents, creators, agents: buildAgentRows(allAgents, slips, creators) };
}

export type PartnerData = Awaited<ReturnType<typeof loadPartners>>;
