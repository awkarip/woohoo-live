"use server";

import { z } from "zod";
import { type BackstageResult, isValidResult, MAX_BACKSTAGE_ROWS } from "@/domain/backstage";
import { isMonth } from "@/domain/calendar";
import { agentProblem, bonusProblem, parseAgent, parseBonusRules, parseCreator, parsePartner, TIER_COUNT, type PartnerKind } from "@/domain/creator";
import { canSeeFinance } from "@/domain/finance";
import type { FormState } from "@/domain/form-state";
import { formatMonth } from "@/lib/format";
import { failure, finish, INVALID, OWNER_ONLY } from "./action-result";
import { currentSource } from "./current-source";
import { loadPartners } from "./load-partners";
import { prepareSalaryCash, readPaymentForm } from "./salary-payment";
import { getViewer } from "./viewer";

const text = z.string().max(400);
const agentForm = z.object({ id: text, name: text, parentId: text, note: text, status: text });
const creatorForm = z.object({ id: text, name: text, username: text, agentId: text, note: text, status: text });
const rulesForm = z.object({ days: z.array(text).length(TIER_COUNT), hours: z.array(text).length(TIER_COUNT), table: z.string().max(5000) });
const slipForm = z.object({
  kind: z.enum(["creator", "agent"]),
  personId: text.min(1),
  month: text.refine(isMonth),
  diamonds: text,
  days: text,
  liveMin: text,
  commission: text,
  amount: text,
  note: text,
});

const backstageForm = z.object({
  month: text.refine(isMonth),
  results: z
    .array(z.object({ username: text, diamonds: z.number(), liveMin: z.number().nullable(), days: z.number().nullable() }).refine(isValidResult))
    .min(1)
    .max(MAX_BACKSTAGE_ROWS),
});

export async function saveAgent(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = agentForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const id = fields.data.id || null;
  const agent = parseAgent(fields.data, id);
  if (!agent.ok) return failure(agent.error);
  return finish(await currentSource().saveAgent(viewer, id, agent.value), `${agent.value.name} tersimpan.`);
}

export async function saveCreator(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = creatorForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const creator = parseCreator(fields.data);
  if (!creator.ok) return failure(creator.error);
  return finish(await currentSource().saveCreator(viewer, fields.data.id || null, creator.value), `${creator.value.name} tersimpan.`);
}

export async function saveBonusRules(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = rulesForm.safeParse({ days: form.getAll("days"), hours: form.getAll("hours"), table: form.get("table") });
  if (!fields.success) return INVALID;
  const { days, hours, table } = fields.data;
  const rules = parseBonusRules({ tiers: days.map((day, i) => ({ days: day, hours: hours[i] ?? "" })), table });
  if (!rules.ok) return failure(rules.error);
  return finish(await currentSource().saveBonusRules(viewer, rules.value), "Aturan bonus tersimpan.");
}

export async function savePartnerSlip(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = slipForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const { kind, personId, month } = fields.data;
  const input = parsePartner(fields.data);
  if (!input.ok) return failure(input.error);
  return finish(await currentSource().savePartnerSlip(viewer, kind, personId, month, input.value), "Tersimpan.");
}

/** Filenya dibaca di browser. Yang dikirim hanya empat angka per akun, lalu diperiksa lagi di sini. */
export async function importBackstage(month: string, results: BackstageResult[]): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = backstageForm.safeParse({ month, results });
  if (!fields.success) return failure("Isi filenya tidak valid. Pilih lagi filenya.");
  const unique = new Map(fields.data.results.map((r) => [r.username, r]));
  return finish(await currentSource().saveBackstage(viewer, fields.data.month, [...unique.values()]), `${unique.size} akun masuk ke ${formatMonth(month)}.`);
}

async function payPartner(kind: PartnerKind, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = readPaymentForm(form);
  if (!fields.ok) return failure(fields.error);
  const { personId, month } = fields.value;

  // Dihitung ulang di server. Angka dari form hanya untuk memastikan yang dilihat owner masih sama.
  const [partners, categories] = await Promise.all([loadPartners(viewer, month), currentSource().listCashCategories(viewer)]);
  const creator = partners.creators.find((r) => kind === "creator" && r.creator.id === personId);
  const agent = partners.agents.find((r) => kind === "agent" && r.agent.id === personId);
  const found = creator
    ? { person: creator.creator, input: creator.input, bonus: creator.bonus, problem: bonusProblem(creator) }
    : agent && { person: agent.agent, input: agent.input, bonus: { tier: 0, reached: 0, net: agent.input.amount }, problem: agentProblem(agent) };
  if (!found) return INVALID;
  const { person, input, problem } = found;
  if (problem) return failure(problem);
  const { tier, reached, net } = found.bonus;
  const label = kind === "creator" ? "Bonus" : "Bayaran agen";
  const cash = prepareSalaryCash(fields.value, { person, amounts: { net, advance: 0 }, debts: [], categories, label });
  if (!cash.ok) return failure(cash.error);
  const { date, description, walletId, categoryId } = cash.value;
  const result = await currentSource().payPartner(viewer, {
    kind, personId, month, date, description, walletId, categoryId, input, bonus: { tier, reached, net },
  });
  return finish(result, `Pembayaran ${person.name} tercatat.`);
}

export async function payCreator(_: FormState, form: FormData): Promise<FormState> {
  return payPartner("creator", form);
}

export async function payAgent(_: FormState, form: FormData): Promise<FormState> {
  return payPartner("agent", form);
}
