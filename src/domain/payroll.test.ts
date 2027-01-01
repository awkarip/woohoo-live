import { describe, expect, it } from "vitest";
import { parsePayslip } from "./finance-input";
import { allocateAdvance, buildPayroll, computePayslip, dailyCoinBonus, EMPTY_PAYSLIP, longLates, paymentProblem, schemeBase, typedSalaries, violationLoss } from "./payroll";
import { parsePayrollRules, RULE_FIELDS, type PayrollRules, type RuleKey } from "./payroll-rules";
import { account, cash, debt, session } from "./test-helpers";
import type { Host, LiveSession } from "./types";

/** Angka karangan, bukan aturan agensi mana pun. */
const rules: PayrollRules = {
  baseMinCoins: 100, basePerCoin: 2.5, baseTier1Coins: 200, baseTier1Pay: 10_000, baseTier2Coins: 300, baseTier2Pay: 20_000,
  baseTier3Pay: 30_000, baseStepPay: 5_000, trainingPay: 7_000, validDayBonus: 4_000, validDays: 3, validHours: 20,
  dailyTier1Coins: 50, dailyTier1Bonus: 1_000, dailyTier2Coins: 90, dailyTier2Bonus: 2_000, contractBonusPct: 10, saweriaSharePct: 25,
  lateFinePerMinute: 10, absentFine: 3_000, coinValue: 10, violationRate: 100,
};
const live = (coins: number, changes: Partial<LiveSession> = {}, usd = coins / 10) =>
  session({ scheduleMin: 360, checkInMin: 360, accounts: [account({ coins, usd, durationMin: 60 })], ...changes });
const absentDay = session({ status: "TANPA KETERANGAN", checkInMin: null, accounts: [] });
const host = (changes: Partial<Host> = {}): Host => ({ id: "h1", code: "H01", name: "ALYA", type: "KONTRAK", status: "AKTIF", note: "", ...changes });

describe("gaji pokok", () => {
  it.each([[0, 0], [99, 248], [100, 10_000], [199, 10_000], [200, 20_000], [299, 20_000], [300, 30_000], [599, 30_000], [600, 35_000], [1500, 50_000]])(
    "%i koin menjadi %i", (coins, pay) => expect(schemeBase(coins, rules)).toBe(pay),
  );

  it("nominal khusus menggantikan skema, termasuk 0", () => {
    const base = (baseOverride: number | null) => computePayslip("PROBATION", [live(300)], rules, { ...EMPTY_PAYSLIP, baseOverride }).base;
    expect([base(null), base(18_000), base(0)]).toEqual([30_000, 18_000, 0]);
  });
});

describe("bonus", () => {
  it.each([[50, 0], [51, 1_000], [89, 1_000], [90, 2_000]])("%i koin sehari mendapat %i", (coins, bonus) =>
    expect(dailyCoinBonus(coins, rules)).toBe(bonus),
  );

  it("bonus harian dihitung per hari, bukan dari total", () => {
    expect(computePayslip("PROBATION", [live(60), live(95), live(10)], rules, EMPTY_PAYSLIP).dailyCoin).toBe(3_000);
  });

  it("valid day cukup salah satu: hari hadir atau jam live", () => {
    const bonus = (sessions: LiveSession[]) => computePayslip("PROBATION", sessions, rules, EMPTY_PAYSLIP).validDay;
    const long = live(1, { accounts: [account({ durationMin: 1200 })] });
    expect([bonus([live(1), live(1)]), bonus([live(1), live(1), live(1)]), bonus([long])]).toEqual([0, 4_000, 4_000]);
  });

  it("bonus kontrak hanya untuk host kontrak, dan Saweria dibagi sesuai persennya", () => {
    const slip = (type: Host["type"]) => computePayslip(type, [live(200)], rules, { ...EMPTY_PAYSLIP, saweria: 1_000 });
    expect(slip("KONTRAK")).toMatchObject({ contractBonus: 200, sosbuzz: 250 });
    expect(slip("PROBATION")).toMatchObject({ contractBonus: 0, sosbuzz: 250 });
  });
});

describe("potongan dan hasil akhir", () => {
  it("telat, tanpa keterangan, dan selisih pelanggaran", () => {
    const late = live(100, { checkInMin: 365 }, 6);
    expect(violationLoss(late, rules)).toBe(400);
    expect(violationLoss(live(100, {}, 50), rules)).toBe(0);
    expect(computePayslip("PROBATION", [late, absentDay], rules, EMPTY_PAYSLIP)).toMatchObject({
      present: 1, absent: 1, lateMin: 5, lateFine: 50, absentFine: 3_000, violation: 400, deductions: 3_450,
    });
  });

  it("gaji bersih adalah gaji kotor dikurangi potongan, dibulatkan ke ribuan", () => {
    const input = { ...EMPTY_PAYSLIP, extraBonus: 1_600, tax: 100, advance: 500 };
    expect(computePayslip("PROBATION", [live(10)], rules, { ...input, baseOverride: 9_000 })).toMatchObject({ gross: 10_600, deductions: 600, net: 10_000 });
    expect(computePayslip("PROBATION", [absentDay], rules, EMPTY_PAYSLIP).net).toBe(-3_000);
  });

  it("training dibayar tetap, tanpa bonus dan denda", () => {
    const sessions = [live(95, { checkInMin: 400 }, 0), live(1), live(1), absentDay];
    expect(computePayslip("TRAINING", sessions, rules, { ...EMPTY_PAYSLIP, saweria: 1_000 })).toMatchObject({ base: 7_000, gross: 7_000, deductions: 0, net: 7_000 });
  });
});

describe("daftar gaji", () => {
  const source = { month: "2026-11", thisMonth: "2026-12", payslips: [], debts: [], rules };

  it("hanya host yang punya data, koin terbanyak di atas", () => {
    const hosts = [host(), host({ id: "h2", name: "BUNGA" }), host({ id: "h3", name: "CITRA" })];
    const rows = buildPayroll({ ...source, hosts, sessions: [live(10), live(20, { hostId: "h2" })] });
    expect(rows.map((r) => r.host.name)).toEqual(["BUNGA", "ALYA"]);
  });

  it("slip yang sudah dibayar memakai angka lama", () => {
    const amounts = computePayslip("PROBATION", [live(300)], rules, EMPTY_PAYSLIP);
    const paid = { date: "2026-12-01", hostType: "PROBATION" as const, amounts, cashNet: amounts.net };
    const payslips = [{ hostId: "h1", month: "2026-11", input: EMPTY_PAYSLIP, paid }];
    const [row] = buildPayroll({ ...source, hosts: [host()], sessions: [live(1)], payslips });
    expect(row).toMatchObject({ hostType: "PROBATION", amounts: { coins: 300 }, warnings: [] });
    expect(row && paymentProblem(row)).toMatch(/sudah dibayar/);
  });

  it("memperingatkan bulan yang belum selesai dan USD kosong", () => {
    const [row] = buildPayroll({ ...source, thisMonth: "2026-11", hosts: [host({ type: "BELUM DIISI" })], sessions: [live(100, {}, 0)] });
    expect(row?.warnings.join(" ")).toMatch(/belum selesai.*Tipe host.*USD-nya kosong/);
  });

  it("menolak membayar gaji minus, nol, dan kasbon berlebih", () => {
    const problem = (input: object, sessions = [live(200)]) => {
      const payslips = [{ hostId: "h1", month: "2026-11", input: { ...EMPTY_PAYSLIP, ...input }, paid: null }];
      const [row] = buildPayroll({ ...source, hosts: [host()], sessions, payslips });
      return row && paymentProblem(row);
    };
    expect(problem({})).toBe(null);
    expect(problem({}, [absentDay])).toMatch(/minus/);
    expect(problem({ baseOverride: 0 }, [live(0)])).toMatch(/nol/);
    expect(problem({ advance: 1 })).toMatch(/sisa kasbon/);
  });
});

it("potongan kasbon melunasi kasbon terlama dulu", () => {
  const advance = (id: string, date: string) => debt({ id, date, kind: "advance", hostId: "h1", amount: 100 });
  const debts = [advance("baru", "2026-11-02"), { ...advance("lama", "2026-11-01"), movements: [cash({ amount: 40 })] }, debt({ id: "piutang" })];
  expect(allocateAdvance(debts, "h1", 100)).toEqual([{ debtId: "lama", amount: 60 }, { debtId: "baru", amount: 40 }]);
  expect(allocateAdvance(debts, "h1", 161)).toBe(null);
  expect(allocateAdvance(debts, "h1", 0)).toEqual([]);
});

describe("isian", () => {
  const form = Object.fromEntries(RULE_FIELDS.map((f) => [f.key, String(rules[f.key]).replace(".", ",")])) as Record<RuleKey, string>;

  it("aturan gaji", () => {
    expect(parsePayrollRules(form)).toEqual({ ok: true, value: rules });
    for (const wrong of [{ absentFine: "" }, { absentFine: "x" }, { baseTier1Coins: "400" }, { saweriaSharePct: "101" }, { dailyTier2Coins: "1" }]) {
      expect(parsePayrollRules({ ...form, ...wrong }).ok, JSON.stringify(wrong)).toBe(false);
    }
  });

  it("slip: kosong berarti 0, kecuali gaji pokok khusus", () => {
    const empty = { baseOverride: "", saweria: "", extraBonus: "", tax: "", advance: "", note: "" };
    expect(parsePayslip(empty)).toEqual({ ok: true, value: EMPTY_PAYSLIP });
    expect(parsePayslip({ ...empty, baseOverride: "0" })).toMatchObject({ value: { baseOverride: 0 } });
    expect(parsePayslip({ ...empty, tax: "1,5" }).ok).toBe(false);
  });
});

it("gaji yang diketik langsung di Kas, tanpa kas dari slip, kasbon, dan gaji bulan lain", () => {
  const category = { type: "expense" as const, groupName: "", isSensitive: true, inProfitLoss: true };
  const categories = [{ ...category, id: "gaji", name: "Gaji" }, { ...category, id: "kasbon", name: "Kasbon", inProfitLoss: false }, { ...category, id: "listrik", name: "Listrik", isSensitive: false }];
  const pay = (id: string, date: string, changes = {}) => cash({ id, date, type: "expense", categoryId: "gaji", ...changes });
  const list = [
    pay("lama", "2026-12-15"), pay("awal", "2026-12-16"), pay("akhir", "2027-01-15"), pay("depan", "2027-01-16"),
    pay("slip", "2026-12-28", { fromSlip: true }), pay("kasbon", "2026-12-28", { categoryId: "kasbon" }), pay("listrik", "2026-12-28", { categoryId: "listrik" }),
  ];
  expect(typedSalaries("2026-12", list, categories).map((t) => t.id)).toEqual(["awal", "akhir"]);
});

it("telat lebih dari satu jam didaftar dengan dendanya, tanpa host training", () => {
  const sessions = [
    live(100, { id: "pas", checkInMin: 420 }), live(100, { id: "lama", checkInMin: 421 }), live(100, { id: "terlama", checkInMin: 500 }),
    live(100, { id: "training", hostId: "h2", checkInMin: 500 }),
  ];
  const hosts = [host(), host({ id: "h2", name: "BARU", type: "TRAINING" })];
  const rows = buildPayroll({ month: "2026-12", thisMonth: "2027-01", hosts, sessions, payslips: [], debts: [], rules });
  expect(longLates(rows, sessions, rules).map((l) => [l.session.id, l.lateMin, l.fine])).toEqual([["terlama", 140, 1400], ["lama", 61, 610]]);
});
