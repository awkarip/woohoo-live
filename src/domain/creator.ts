/**
 * Host luar dan sub agent. Akunnya tidak dipegang agensi, jadi hasil live mereka bukan omzet.
 * Host luar tidak digaji, hanya mendapat bonus kalau Berlian, hari, dan jam live-nya memenuhi target.
 */
import type { Checked } from "./finance-input";
import { parseWhole } from "./parse-input";
import { fail, MAX_AMOUNT } from "./parse-result";
import { parseUsername } from "./roster";

type PartnerStatus = "AKTIF" | "NONAKTIF";

export interface Agent {
  id: string;
  code: string;
  name: string;
  /** Agen senior yang membinanya. */
  parentId: string | null;
  note: string;
  status: PartnerStatus;
}
export type AgentInput = Omit<Agent, "id" | "code">;

export interface Creator {
  id: string;
  code: string;
  name: string;
  username: string;
  agentId: string | null;
  note: string;
  status: PartnerStatus;
}
export type CreatorInput = Omit<Creator, "id" | "code">;

/** Syarat hari dan jam live, dari yang paling ringan. */
export interface BonusTier {
  days: number;
  hours: number;
}

/** Bonus untuk satu batas Berlian. Urutan `pay` sama dengan urutan tier. */
export interface BonusRow {
  diamonds: number;
  pay: number[];
}

/** Diisi owner. Angkanya rahasia agensi, jadi tidak boleh ditulis di kode. */
export interface BonusRules {
  tiers: BonusTier[];
  rows: BonusRow[];
}

export const TIER_COUNT = 3;

/** Isian satu bulan. Host luar memakai semua kecuali `amount`, sub agent hanya `amount` dan `note`. */
export interface PartnerInput {
  diamonds: number;
  days: number;
  liveMin: number;
  /** Komisi rupiah yang diterima agensi dari akun ini. */
  commission: number;
  /** Bayaran sub agent. */
  amount: number;
  note: string;
}

export const EMPTY_PARTNER: PartnerInput = { diamonds: 0, days: 0, liveMin: 0, commission: 0, amount: 0, note: "" };

export interface BonusResult {
  /** 1 sampai 3. 0 kalau syarat hari dan jamnya belum terpenuhi. */
  tier: number;
  /** Batas Berlian yang tercapai. 0 kalau belum ada. */
  reached: number;
  net: number;
}

export interface PaidPartner extends BonusResult {
  date: string;
  /** Uang keluar di Kas. Beda dari `net` kalau kasnya diubah. */
  cashNet: number;
}

export type PartnerKind = "creator" | "agent";

export interface PartnerSlip {
  kind: PartnerKind;
  personId: string;
  month: string;
  input: PartnerInput;
  paid: PaidPartner | null;
}

/** Tier tertinggi yang hari dan jamnya terpenuhi, lalu batas Berlian tertinggi yang tercapai. */
export function computeBonus({ diamonds, days, liveMin }: PartnerInput, rules: BonusRules): BonusResult {
  const tier = rules.tiers.findLastIndex((t) => days >= t.days && liveMin >= t.hours * 60) + 1;
  const row = rules.rows.findLast((r) => diamonds >= r.diamonds);
  return { tier, reached: row?.diamonds ?? 0, net: (tier > 0 && row?.pay[tier - 1]) || 0 };
}

/** Yang masih kurang untuk bonus paling kecil. Kosong kalau targetnya sudah tercapai. */
export function missingForBonus({ diamonds, days, liveMin }: PartnerInput, rules: BonusRules) {
  const lowest = rules.tiers[0];
  return {
    diamonds: Math.max(0, (rules.rows[0]?.diamonds ?? 0) - diamonds),
    days: Math.max(0, (lowest?.days ?? 0) - days),
    minutes: Math.max(0, (lowest?.hours ?? 0) * 60 - liveMin),
  };
}

/** null kalau belum ada jam live. */
export const diamondsPerHour = ({ diamonds, liveMin }: PartnerInput): number | null => (liveMin > 0 ? (diamonds * 60) / liveMin : null);

export interface CreatorRow {
  creator: Creator;
  agentName: string;
  input: PartnerInput;
  /** null kalau bulan ini belum diisi. */
  isFilled: boolean;
  previous: PartnerInput | null;
  bonus: BonusResult;
  paid: PaidPartner | null;
}

interface PartnerData {
  creators: Creator[];
  agents: Agent[];
  slips: PartnerSlip[];
  previousSlips: PartnerSlip[];
  rules: BonusRules | null;
}

const NO_BONUS: BonusResult = { tier: 0, reached: 0, net: 0 };
const slipOf = (slips: PartnerSlip[], kind: PartnerKind, id: string) => slips.find((s) => s.kind === kind && s.personId === id);
const byName = <T>(nameOf: (item: T) => string) => (a: T, b: T) => nameOf(a).localeCompare(nameOf(b), "id");

/** Semua host luar aktif, ditambah yang nonaktif tapi punya data di bulan itu. */
export function buildCreatorRows({ creators, agents, slips, previousSlips, rules }: PartnerData): CreatorRow[] {
  const agentNames = new Map(agents.map((a) => [a.id, a.name]));
  return creators
    .flatMap((creator): CreatorRow[] => {
      const slip = slipOf(slips, "creator", creator.id);
      if (!slip && creator.status !== "AKTIF") return [];
      const input = slip?.input ?? EMPTY_PARTNER;
      return [
        {
          creator,
          agentName: agentNames.get(creator.agentId ?? "") ?? "",
          input,
          isFilled: slip !== undefined,
          previous: slipOf(previousSlips, "creator", creator.id)?.input ?? null,
          bonus: slip?.paid ?? (rules ? computeBonus(input, rules) : NO_BONUS),
          paid: slip?.paid ?? null,
        },
      ];
    })
    .toSorted(byName((r) => r.creator.name));
}

export interface AgentRow {
  agent: Agent;
  parentName: string;
  creators: number;
  diamonds: number;
  commission: number;
  bonus: number;
  input: PartnerInput;
  paid: PaidPartner | null;
}

/** Host dihitung dari agennya sekarang, karena perpindahan agen belum dicatat per bulan. */
export function buildAgentRows(agents: Agent[], slips: PartnerSlip[], rows: CreatorRow[]): AgentRow[] {
  const names = new Map(agents.map((a) => [a.id, a.name]));
  return agents
    .flatMap((agent): AgentRow[] => {
      const slip = slipOf(slips, "agent", agent.id);
      const own = rows.filter((r) => r.creator.agentId === agent.id);
      if (!slip && own.length === 0 && agent.status !== "AKTIF") return [];
      const sum = (pick: (r: CreatorRow) => number) => own.reduce((total, r) => total + pick(r), 0);
      return [
        {
          agent,
          parentName: names.get(agent.parentId ?? "") ?? "",
          creators: own.length,
          diamonds: sum((r) => r.input.diamonds),
          commission: sum((r) => r.input.commission),
          bonus: sum((r) => r.bonus.net),
          input: slip?.input ?? EMPTY_PARTNER,
          paid: slip?.paid ?? null,
        },
      ];
    })
    .toSorted(byName((r) => r.agent.name));
}

/** Alasan bonus belum bisa dibayar, atau null kalau bisa. */
export function bonusProblem(row: CreatorRow): string | null {
  if (row.paid) return "Slip ini sudah dibayar.";
  if (!row.isFilled) return "Isi dulu hasil bulan ini.";
  return row.bonus.net === 0 ? "Belum mencapai target, jadi tidak ada bonus." : null;
}

export function agentProblem(row: AgentRow): string | null {
  if (row.paid) return "Slip ini sudah dibayar.";
  return row.input.amount === 0 ? "Isi dulu bayaran bulan ini." : null;
}

export const countUnpaidPartners = (creators: CreatorRow[], agents: AgentRow[]): number =>
  creators.filter((r) => bonusProblem(r) === null).length + agents.filter((r) => agentProblem(r) === null).length;

// Isian ------------------------------------------------------------------------

const MAX_NAME = 60;
const MAX_NOTE = 300;
const MAX_LIVE_MIN = 31 * 24 * 60;

function parsePerson(form: { name: string; note: string; status: string }): Checked<{ name: string; note: string; status: PartnerStatus }> {
  const name = form.name.trim().replace(/\s+/g, " ");
  const note = form.note.trim();
  if (!name) return fail("Isi nama.");
  if (name.length > MAX_NAME) return fail(`Nama paling panjang ${MAX_NAME} huruf.`);
  if (note.length > MAX_NOTE) return fail(`Catatan paling panjang ${MAX_NOTE} huruf.`);
  return { ok: true, value: { name, note, status: form.status === "NONAKTIF" ? "NONAKTIF" : "AKTIF" } };
}

export function parseCreator(form: Record<keyof CreatorInput, string>): Checked<CreatorInput> {
  const person = parsePerson(form);
  if (!person.ok) return person;
  const username = parseUsername(form.username);
  if (!username.ok) return username;
  return { ok: true, value: { ...person.value, username: username.value, agentId: form.agentId || null } };
}

export function parseAgent(form: Record<keyof AgentInput, string>, id: string | null): Checked<AgentInput> {
  const person = parsePerson(form);
  if (!person.ok) return person;
  if (form.parentId && form.parentId === id) return fail("Agen tidak bisa membina dirinya sendiri.");
  return { ok: true, value: { ...person.value, parentId: form.parentId || null } };
}

/** Jam live sebulan: `55` atau `55:30`. Hasilnya menit. */
function parseLiveHours(text: string): number | null {
  const match = /^(\d{1,3})(?:[:.](\d{2}))?$/.exec(text.trim() || "0");
  const minutes = Number(match?.[2] ?? 0);
  return match && minutes < 60 ? Number(match[1]) * 60 + minutes : null;
}

export function parsePartner(form: Record<keyof PartnerInput, string>): Checked<PartnerInput> {
  const values = { diamonds: 0, days: 0, commission: 0, amount: 0 };
  for (const key of ["diamonds", "days", "commission", "amount"] as const) {
    const parsed = parseWhole(form[key]);
    if (!parsed.ok) return fail("Isi dengan angka tanpa koma, contoh 60.000.");
    if ((parsed.value ?? 0) > MAX_AMOUNT) return fail("Angkanya terlalu besar.");
    values[key] = parsed.value ?? 0;
  }
  if (values.days > 31) return fail("Hari live paling banyak 31.");
  const liveMin = parseLiveHours(form.liveMin);
  if (liveMin === null || liveMin > MAX_LIVE_MIN) return fail("Jam live ditulis seperti 55 atau 55:30.");
  const note = form.note.trim();
  if (note.length > MAX_NOTE) return fail(`Catatan paling panjang ${MAX_NOTE} huruf.`);
  return { ok: true, value: { ...values, liveMin, note } };
}

/** `tiers` berisi hari dan jam per tier. `table` satu baris per batas Berlian: Berlian, lalu bonus tiap tier. */
export function parseBonusRules(form: { tiers: { days: string; hours: string }[]; table: string }): Checked<BonusRules> {
  const tiers: BonusTier[] = [];
  for (const [i, tier] of form.tiers.entries()) {
    const [days, hours] = [parseWhole(tier.days), parseWhole(tier.hours)];
    if (!days.ok || !hours.ok || !days.value || !hours.value) return fail(`Isi hari dan jam tier ${i + 1}.`);
    if (days.value > 31 || hours.value > 744) return fail(`Hari atau jam tier ${i + 1} terlalu besar.`);
    const before = tiers.at(-1);
    if (before && (days.value < before.days || hours.value < before.hours)) return fail(`Syarat tier ${i + 1} harus lebih berat dari tier ${i}.`);
    tiers.push({ days: days.value, hours: hours.value });
  }
  const rows: BonusRow[] = [];
  for (const line of form.table.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const numbers = line.split(/[\s|;]+/).filter(Boolean).map(parseWhole);
    const [diamonds, ...pay] = numbers.flatMap((n) => (n.ok && n.value !== null && n.value <= MAX_AMOUNT ? [n.value] : []));
    if (!diamonds || numbers.length !== TIER_COUNT + 1 || pay.length !== TIER_COUNT) {
      return fail(`Baris "${line.slice(0, 60)}" harus berisi ${TIER_COUNT + 1} angka: Berlian, lalu bonus tier 1 sampai ${TIER_COUNT}.`);
    }
    if (diamonds <= (rows.at(-1)?.diamonds ?? 0)) return fail("Urutkan Berlian dari yang paling kecil, tanpa ada yang sama.");
    rows.push({ diamonds, pay });
  }
  if (rows.length === 0) return fail("Isi tabel bonusnya.");
  return { ok: true, value: { tiers, rows } };
}
