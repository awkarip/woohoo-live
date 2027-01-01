import { describe, expect, it } from "vitest";
import {
  agentProblem, bonusProblem, buildAgentRows, buildCreatorRows, computeBonus, countUnpaidPartners, diamondsPerHour, EMPTY_PARTNER,
  missingForBonus, parseAgent, parseBonusRules, parseCreator, parsePartner, type BonusRules, type Creator, type PartnerSlip,
} from "./creator";

/** Angka karangan. */
const rules: BonusRules = {
  tiers: [{ days: 10, hours: 40 }, { days: 14, hours: 60 }, { days: 20, hours: 80 }],
  rows: [{ diamonds: 100, pay: [1, 2, 3] }, { diamonds: 400, pay: [10, 20, 30] }],
};
const input = (diamonds: number, days: number, hours: number) => ({ ...EMPTY_PARTNER, diamonds, days, liveMin: hours * 60 });
const bonus = (...args: [number, number, number]) => computeBonus(input(...args), rules);

describe("bonus target", () => {
  it("memakai tier tertinggi dan batas Berlian tertinggi yang tercapai", () => {
    expect(bonus(100, 10, 40)).toEqual({ tier: 1, reached: 100, net: 1 });
    expect(bonus(399, 14, 60)).toEqual({ tier: 2, reached: 100, net: 2 });
    expect(bonus(5000, 31, 300)).toEqual({ tier: 3, reached: 400, net: 30 });
  });

  it("hari dan jam harus terpenuhi dua-duanya", () => {
    expect(bonus(400, 20, 60).tier).toBe(2);
    expect(bonus(400, 10, 200).tier).toBe(1);
    expect(computeBonus({ ...input(400, 10, 0), liveMin: 40 * 60 - 1 }, rules)).toEqual({ tier: 0, reached: 400, net: 0 });
  });

  it("Berlian di bawah batas pertama tidak mendapat bonus", () => {
    expect(bonus(99, 31, 300)).toEqual({ tier: 3, reached: 0, net: 0 });
    expect(missingForBonus(input(60, 12, 30), rules)).toEqual({ diamonds: 40, days: 0, minutes: 600 });
  });

  it("Berlian per jam", () => {
    expect(diamondsPerHour(input(3000, 5, 10))).toBe(300);
    expect(diamondsPerHour(input(3000, 5, 0))).toBe(null);
  });
});

describe("daftar", () => {
  const person = (id: string, changes: Partial<Creator> = {}): Creator => ({ id, code: id, name: id, username: id, agentId: "a1", note: "", status: "AKTIF", ...changes });
  const slip = (personId: string, changes: Partial<PartnerSlip> = {}): PartnerSlip => ({ kind: "creator", personId, month: "2026-12", input: input(400, 20, 80), paid: null, ...changes });
  const agents = [
    { id: "a1", code: "SA01", name: "Senior", parentId: null, note: "", status: "AKTIF" as const },
    { id: "a2", code: "SA02", name: "Baru", parentId: "a1", note: "", status: "AKTIF" as const },
  ];
  const build = (creators: Creator[], slips: PartnerSlip[], bonusRules: BonusRules | null = rules) =>
    buildCreatorRows({ creators, agents, slips, previousSlips: [], rules: bonusRules });

  it("slip yang sudah dibayar memakai angka saat dibayar", () => {
    const paid = { date: "2027-01-02", tier: 1, reached: 100, net: 7, cashNet: 7 };
    const [row] = build([person("h1")], [slip("h1", { paid })]);
    expect(row?.bonus.net).toBe(7);
    expect(row && bonusProblem(row)).toMatch(/sudah dibayar/);
  });

  it("yang nonaktif hanya tampil kalau punya data", () => {
    const creators = [person("h2", { status: "NONAKTIF" }), person("h1", { status: "NONAKTIF" })];
    expect(build(creators, [slip("h1")]).map((r) => r.creator.id)).toEqual(["h1"]);
  });

  it("menjelaskan kenapa belum bisa dibayar", () => {
    const problems = build([person("h1"), person("h2"), person("h3")], [slip("h1"), slip("h2", { input: input(1, 1, 1) })]).map(bonusProblem);
    expect(problems).toEqual([null, expect.stringMatching(/target/), expect.stringMatching(/Isi dulu/)]);
    expect(build([person("h1")], [slip("h1")], null)[0]?.bonus.net).toBe(0);
  });

  it("menjumlahkan host per agen, dan bayaran agen dari isian owner", () => {
    const slips = [slip("h1", { input: { ...input(400, 20, 80), commission: 50 } }), slip("h2"), slip("a1", { kind: "agent", input: { ...EMPTY_PARTNER, amount: 9 } })];
    const creators = build([person("h1"), person("h2"), person("h3", { agentId: null })], slips);
    const rows = buildAgentRows(agents, slips, creators);
    expect(rows.map((r) => [r.agent.name, r.parentName, r.creators, r.diamonds, r.commission, r.bonus])).toEqual([["Baru", "Senior", 0, 0, 0, 0], ["Senior", "", 2, 800, 50, 60]]);
    expect(rows.map(agentProblem)).toEqual([expect.stringMatching(/Isi dulu/), null]);
    expect(countUnpaidPartners(creators, rows)).toBe(3);
  });
});

describe("isian", () => {
  const form = { diamonds: "60.000", days: "18", liveMin: "70:30", commission: "", amount: "", note: "" };

  it("hasil bulanan", () => {
    expect(parsePartner(form)).toEqual({ ok: true, value: { diamonds: 60_000, days: 18, liveMin: 4230, commission: 0, amount: 0, note: "" } });
    expect(parsePartner({ ...form, liveMin: "55" })).toMatchObject({ value: { liveMin: 3300 } });
    for (const wrong of [{ days: "32" }, { liveMin: "70:60" }, { liveMin: "70,5" }, { liveMin: "745" }, { diamonds: "1,5" }]) {
      expect(parsePartner({ ...form, ...wrong }).ok, JSON.stringify(wrong)).toBe(false);
    }
  });

  it("host luar dan agen", () => {
    const creator = { name: " MIRA ", username: "@Mira.Luar", agentId: "", note: "", status: "AKTIF" };
    expect(parseCreator(creator)).toMatchObject({ value: { name: "MIRA", username: "mira.luar", agentId: null } });
    expect(parseCreator({ ...creator, username: "a b" }).ok).toBe(false);
    expect(parseAgent({ name: "X", parentId: "a1", note: "", status: "AKTIF" }, "a1").ok).toBe(false);
  });

  it("tabel bonus bisa ditempel, dengan titik ribuan, tab, atau garis", () => {
    const tiers = [{ days: "10", hours: "40" }, { days: "14", hours: "60" }, { days: "20", hours: "80" }];
    expect(parseBonusRules({ tiers, table: "100 1 2 3\n\n| 1.400 | 10 | 20 | 30 |\n" })).toEqual({
      ok: true, value: { tiers: rules.tiers, rows: [{ diamonds: 100, pay: [1, 2, 3] }, { diamonds: 1400, pay: [10, 20, 30] }] },
    });
    for (const table of ["", "100 1 2", "100 1 2 x", "400 1 2 3\n100 1 2 3", "100 1 2 3\n100 1 2 3"]) {
      expect(parseBonusRules({ tiers, table }).ok, table).toBe(false);
    }
    expect(parseBonusRules({ tiers: tiers.toReversed(), table: "100 1 2 3" }).ok).toBe(false);
  });
});
