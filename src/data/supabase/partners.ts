/** Host luar dan sub agent dari Supabase. */
import { z } from "zod";
import type { BackstageResult } from "@/domain/backstage";
import { monthOf } from "@/domain/calendar";
import type { Agent, Creator, PartnerInput, PartnerKind, PartnerSlip } from "@/domain/creator";
import { createDataClient } from "@/lib/supabase/server";
import type { PartnerSource } from "../partner-source";
import { COUNT, fetchAll } from "./fetch-all";
import { cashNetOf, SLIP_CASH, slipCash } from "./payroll";
import { callSave, saveRow } from "./save-row";

const person = { id: z.string(), code: z.string(), name: z.string(), note: z.string(), status: z.enum(["AKTIF", "NONAKTIF"]) };

const agentRow = z
  .object({ ...person, parent_id: z.string().nullable() })
  .transform(({ parent_id, ...row }): Agent => ({ ...row, parentId: parent_id }));
const creatorRow = z
  .object({ ...person, username: z.string(), agent_id: z.string().nullable() })
  .transform(({ agent_id, ...row }): Creator => ({ ...row, agentId: agent_id }));

const rulesSchema = z.object({
  tiers: z.array(z.object({ days: z.number(), hours: z.number() })),
  rows: z.array(z.object({ diamonds: z.number(), pay: z.array(z.number()) })),
});

const slipRow = z
  .object({
    creator_id: z.string().nullable(),
    agent_id: z.string().nullable(),
    month: z.string(),
    diamonds: z.number(),
    days: z.number(),
    live_min: z.number(),
    commission: z.number(),
    amount: z.number(),
    note: z.string(),
    paid_on: z.string().nullable(),
    detail: z.object({ tier: z.number(), reached: z.number(), net: z.number() }).nullable(),
    cash_transactions: slipCash,
  })
  .transform(({ creator_id, agent_id, month, live_min, paid_on, detail, cash_transactions, ...input }): PartnerSlip => ({
    kind: creator_id ? "creator" : "agent",
    personId: creator_id ?? agent_id ?? "",
    month: monthOf(month),
    input: { ...input, liveMin: live_min },
    paid: paid_on === null || detail === null ? null : { ...detail, date: paid_on, cashNet: cashNetOf(cash_transactions) },
  }));

const backstageRow = z
  .object({ username: z.string(), diamonds: z.number(), live_min: z.number().nullable(), days: z.number().nullable() })
  .transform(({ live_min, ...row }): BackstageResult => ({ ...row, liveMin: live_min }));

const toRow = ({ liveMin, ...input }: PartnerInput) => ({ ...input, live_min: liveMin });
const personArgs = (kind: PartnerKind, id: string) => ({
  p_creator_id: kind === "creator" ? id : null,
  p_agent_id: kind === "agent" ? id : null,
});

export const supabasePartners: PartnerSource = {
  async listAgents(viewer) {
    const supabase = await createDataClient();
    const data = await fetchAll("sub agent", (from, to) =>
      supabase.from("agents").select("id, code, name, parent_id, note, status", COUNT).eq("agency_id", viewer.agencyId).order("code").range(from, to),
    );
    return z.array(agentRow).parse(data);
  },

  async saveAgent(viewer, id, { parentId: parent_id, ...values }) {
    const duplicateMessage = `${values.name} sudah ada di daftar.`;
    return saveRow(await createDataClient(), viewer, { table: "agents", id, values: { ...values, parent_id }, duplicateMessage });
  },

  async listCreators(viewer) {
    const supabase = await createDataClient();
    const data = await fetchAll("host luar", (from, to) =>
      supabase
        .from("creators")
        .select("id, code, name, username, agent_id, note, status", COUNT)
        .eq("agency_id", viewer.agencyId)
        .order("code")
        .range(from, to),
    );
    return z.array(creatorRow).parse(data);
  },

  async saveCreator(viewer, id, { agentId: agent_id, ...values }) {
    const duplicateMessage = `@${values.username} sudah ada di daftar.`;
    return saveRow(await createDataClient(), viewer, { table: "creators", id, values: { ...values, agent_id }, duplicateMessage });
  },

  async getBonusRules(viewer) {
    const supabase = await createDataClient();
    const { data, error } = await supabase.from("bonus_rules").select("rules").eq("agency_id", viewer.agencyId).maybeSingle();
    if (error) throw new Error(`Gagal membaca aturan bonus: ${error.message}`);
    return z.object({ rules: rulesSchema }).nullable().parse(data)?.rules ?? null;
  },

  async saveBonusRules(viewer, rules) {
    return callSave(await createDataClient(), "save_bonus_rules", { p_agency_id: viewer.agencyId, p_rules: rules });
  },

  async listBackstage(viewer, month) {
    const supabase = await createDataClient();
    const data = await fetchAll("data Backstage", (from, to) =>
      supabase
        .from("backstage_results")
        .select("username, diamonds, live_min, days", COUNT)
        .eq("agency_id", viewer.agencyId)
        .eq("month", `${month}-01`)
        .order("username")
        .range(from, to),
    );
    return z.array(backstageRow).parse(data);
  },

  async saveBackstage(viewer, month, results) {
    const rows = results.map(({ liveMin, ...row }) => ({ ...row, live_min: liveMin }));
    return callSave(await createDataClient(), "import_backstage", { p_agency_id: viewer.agencyId, p_month: `${month}-01`, p_rows: rows });
  },

  async listPartnerSlips(viewer, month) {
    const supabase = await createDataClient();
    const data = await fetchAll("slip bonus", (from, to) =>
      supabase
        .from("partner_slips")
        .select(`creator_id, agent_id, month, diamonds, days, live_min, commission, amount, note, paid_on, detail, ${SLIP_CASH}`, COUNT)
        .eq("agency_id", viewer.agencyId)
        .eq("month", `${month}-01`)
        .order("code")
        .range(from, to),
    );
    return z.array(slipRow).parse(data);
  },

  async savePartnerSlip(viewer, kind, personId, month, input) {
    return callSave(await createDataClient(), "save_partner_slip", {
      p_agency_id: viewer.agencyId,
      ...personArgs(kind, personId),
      p_month: `${month}-01`,
      p_input: toRow(input),
    });
  },

  async payPartner(viewer, { kind, personId, bonus, input, ...cash }) {
    const { diamonds, days, live_min, amount } = toRow(input);
    return callSave(await createDataClient(), "pay_partner_slip", {
      p_agency_id: viewer.agencyId,
      ...personArgs(kind, personId),
      p_month: `${cash.month}-01`,
      p_paid_on: cash.date,
      p_detail: bonus,
      p_seen: { diamonds, days, live_min, amount },
      p_description: cash.description,
      p_wallet_id: cash.walletId,
      p_category_id: cash.categoryId,
    });
  },
};
