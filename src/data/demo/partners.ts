/** Host luar dan sub agent di mode contoh. */
import type { BackstageResult } from "@/domain/backstage";
import { EMPTY_PARTNER } from "@/domain/creator";
import { canSeeFinance } from "@/domain/finance";
import type { PartnerSource } from "../partner-source";
import { cashNetOf, recordSalary } from "./payroll";
import { savePerson } from "./people";
import { agencyOf, isReadOnly, READ_ONLY } from "./store";

export const demoPartners: PartnerSource = {
  async listAgents(viewer) {
    return canSeeFinance(viewer.role) ? agencyOf(viewer).agents : [];
  },
  async saveAgent(viewer, id, input) {
    const { id: agencyId, agents } = agencyOf(viewer);
    return savePerson(agents, id, input, (n) => ({ ...input, id: `${agencyId}-sa${n}`, code: `SA${String(n).padStart(2, "0")}` }));
  },
  async listCreators(viewer) {
    return canSeeFinance(viewer.role) ? agencyOf(viewer).creators : [];
  },
  async saveCreator(viewer, id, input) {
    const { id: agencyId, creators, accounts } = agencyOf(viewer);
    if (creators.some((c) => c.id !== id && c.username === input.username)) return { ok: false, error: `@${input.username} sudah ada di daftar.` };
    if (input.status === "AKTIF" && accounts.some((a) => a.username === input.username && a.status !== "NONAKTIF")) {
      return { ok: false, error: `@${input.username} masih terdaftar sebagai akun agensi. Nonaktifkan dulu di Host & Akun.` };
    }
    // Nama host luar boleh sama, yang tidak boleh sama hanya username-nya.
    if (id) return savePerson(creators.filter((c) => c.id === id), id, input, () => ({ ...input, id, code: "" }));
    if (isReadOnly()) return READ_ONLY;
    const number = creators.length + 1;
    creators.push({ ...input, id: `${agencyId}-hl${number}`, code: `HL${String(number).padStart(3, "0")}` });
    return { ok: true };
  },
  async getBonusRules(viewer) {
    return canSeeFinance(viewer.role) ? agencyOf(viewer).bonusRules : null;
  },
  async saveBonusRules(viewer, rules) {
    if (isReadOnly()) return READ_ONLY;
    agencyOf(viewer).bonusRules = rules;
    return { ok: true };
  },
  async listPartnerSlips(viewer, month) {
    if (!canSeeFinance(viewer.role)) return [];
    const { partnerSlips, cash } = agencyOf(viewer);
    return partnerSlips
      .filter((s) => s.month === month)
      .map(({ cashIds, ...slip }) => ({ ...slip, paid: slip.paid && { ...slip.paid, cashNet: cashNetOf(cash, cashIds) } }));
  },
  async savePartnerSlip(viewer, kind, personId, month, input) {
    if (isReadOnly()) return READ_ONLY;
    const { partnerSlips } = agencyOf(viewer);
    const slip = partnerSlips.find((s) => s.kind === kind && s.personId === personId && s.month === month);
    if (!slip) partnerSlips.push({ kind, personId, month, input, paid: null, cashIds: [] });
    else if (slip.paid && JSON.stringify({ ...slip.input, commission: 0 }) !== JSON.stringify({ ...slip.input, ...input, commission: 0 })) {
      return { ok: false, error: "Slip ini sudah dibayar, jadi hanya komisinya yang bisa diubah." };
    } else slip.input = { ...slip.input, ...input };
    return { ok: true };
  },
  async listBackstage(viewer, month) {
    return canSeeFinance(viewer.role) ? [...(agencyOf(viewer).backstage.get(month)?.values() ?? [])] : [];
  },
  async saveBackstage(viewer, month, results) {
    if (isReadOnly()) return READ_ONLY;
    const { backstage, creators, partnerSlips } = agencyOf(viewer);
    const saved = backstage.get(month) ?? new Map<string, BackstageResult>();
    backstage.set(month, saved);
    for (const result of results) {
      const { username, diamonds, liveMin, days } = result;
      saved.set(username, result);
      const creator = creators.find((c) => c.username === username && c.status === "AKTIF");
      if (!creator) continue;
      const slip = partnerSlips.find((s) => s.kind === "creator" && s.personId === creator.id && s.month === month);
      if (slip?.paid) continue;
      const input = { ...(slip?.input ?? EMPTY_PARTNER), diamonds, ...(liveMin !== null && { liveMin }), ...(days !== null && { days }) };
      if (slip) slip.input = input;
      else partnerSlips.push({ kind: "creator", personId: creator.id, month, input, paid: null, cashIds: [] });
    }
    return { ok: true };
  },
  async payPartner(viewer, { kind, personId, bonus, ...cash }) {
    const agency = agencyOf(viewer);
    const slip = agency.partnerSlips.find((s) => s.kind === kind && s.personId === personId && s.month === cash.month);
    if (!slip) return { ok: false, error: "Isi dulu hasil bulan ini." };
    if (slip.paid) return { ok: false, error: "Slip ini sudah dibayar." };
    const payee = [...agency.creators, ...agency.agents].find((p) => p.id === personId)?.name ?? "";
    const recorded = recordSalary(agency, { ...cash, repayCategoryId: null, repayments: [] }, payee, { net: bonus.net, advance: 0 });
    if ("ok" in recorded) return recorded;
    slip.cashIds = recorded.cashIds;
    slip.paid = { ...bonus, date: cash.date, cashNet: bonus.net };
    return { ok: true };
  },
};
