import { expect, it } from "vitest";
import { buildAccountPayouts, buildPayoutRows, groupIncome, payoutCategories, splitCommission, splitPayouts, pendingWithdrawals, saweriaStatus } from "./payout";
import { account, cash, session } from "./test-helpers";

it("membandingkan uang cair dengan perkiraan per bulan live", () => {
  const totals = [{ month: "2026-12", liveUsd: 100, paidUsd: 60, paidAmount: 990_000, paidGross: 1_000_000 }];
  const rows = buildPayoutRows("2027-01", 3, totals, { "2026-12": 18000 });
  expect(rows.map((r) => [r.month, r.estimated, r.difference])).toEqual([
    ["2027-01", 0, 0],
    ["2026-12", 1_800_000, -800_000],
    ["2026-11", null, null],
  ]);
});

it("membandingkan hasil live dan uang yang ditarik per akun", () => {
  const accounts = ["a1", "a2", "a3"].map((id) => ({ id, code: id, username: `akun.${id}`, status: "AKTIF" as const, note: "" }));
  const sessions = [
    session({ hostId: "h1", accounts: [account({ accountId: "a1", usd: 4 }), account({ slot: 2, accountId: "a2", usd: 1 })] }),
    session({ hostId: "h2", accounts: [account({ accountId: "a1", usd: 6 })] }),
    session({ hostId: "h3", accounts: [account({ accountId: null, usd: 0 })] }),
  ];
  const { gifts, commissions } = splitPayouts([
    cash({ payoutKind: "gift", payoutMonth: "2026-12", payoutAccountId: "a1", amount: 88_000, payoutGross: 90_000 }),
    cash({ payoutKind: "gift", payoutMonth: "2026-12", amount: 500 }),
    cash({ payoutKind: "commission", payoutMonth: "2026-12", amount: 7000 }),
  ]);
  expect(commissions.map((t) => t.amount)).toEqual([7000]);
  const rows = buildAccountPayouts(sessions, gifts, accounts, 10_000);
  expect(rows.map((r) => [r.username, r.hosts, r.estimated, r.withdrawn, r.paid, r.difference])).toEqual([
    ["akun.a1", 2, 100_000, 90_000, 88_000, -10_000],
    ["akun.a2", 1, 10_000, 0, 0, -10_000],
    ["", 0, 0, 500, 500, 500],
  ]);
  expect(buildAccountPayouts(sessions, gifts, accounts, null)[0]).toMatchObject({ estimated: null, difference: null });
});

it("membagi komisi agensi, dan jumlahnya selalu sama dengan yang cair", () => {
  expect(splitCommission(300, [70, 30])).toEqual({ total: 300, outside: 100, own: 200, problem: null });
  expect(splitCommission(300, [400])).toEqual({ total: 300, outside: 300, own: 0, problem: "too-large" });
  expect(splitCommission(0, [50])).toEqual({ total: 0, outside: 0, own: 0, problem: "not-received" });
  expect(splitCommission(300, [0, 0]).problem).toBe("no-detail");
  expect(splitCommission(300, []).problem).toBe(null);
  expect(splitCommission(0, [0]).problem).toBe(null);
});

it("merinci uang masuk per jenis dan akun, dan jumlahnya sama dengan uang yang diterima", () => {
  const gift = { type: "income", payoutKind: "gift", payoutMonth: "2026-12", payoutAccountId: "a1" } as const;
  const rows = groupIncome([
    cash({ ...gift, amount: 100, payoutGross: 120 }),
    cash({ ...gift, amount: 50 }),
    cash({ ...gift, payoutKind: "sosbuzz", amount: 30 }),
    cash({ type: "income", amount: 10 }),
    cash({ type: "expense", amount: 999 }),
  ]);
  expect(rows).toEqual([
    { kind: "gift", accountId: "a1", count: 2, gross: 170, received: 150 },
    { kind: "sosbuzz", accountId: "a1", count: 1, gross: 30, received: 30 },
    { kind: null, accountId: null, count: 1, gross: 10, received: 10 },
  ]);
});

it("mengingat kategori terakhir per jenis", () => {
  const category = (id: string) => ({ id, name: id, type: "income" as const, groupName: "", isSensitive: false, inProfitLoss: true });
  const used = cash({ type: "income", payoutKind: "gift", payoutMonth: "2026-12", categoryId: "koin" });
  expect(payoutCategories([used], [category("koin"), category("lain")])).toEqual({ gift: "koin", sosbuzz: "", commission: "" });
  expect(payoutCategories([], [category("koin")])).toEqual({ gift: "koin", sosbuzz: "koin", commission: "koin" });
});

it("kategori ditebak dari namanya kalau jenisnya belum pernah dicatat", () => {
  const list = ["CASH MASUK", "Pendapatan Koin", "Pendapatan Saweria", "Pendapatan Agency"].map((name) => ({ id: name, name, type: "income" as const, groupName: "", isSensitive: false, inProfitLoss: true }));
  expect(payoutCategories([], list)).toEqual({ gift: "Pendapatan Koin", sosbuzz: "Pendapatan Saweria", commission: "Pendapatan Agency" });
  expect(payoutCategories([cash({ payoutKind: "gift", payoutMonth: "2026-12", categoryId: "CASH MASUK" })], list).gift).toBe("CASH MASUK");
});

it("Saweria di gaji dibanding yang sudah masuk kas", () => {
  expect(saweriaStatus([700, 300], [cash({ payoutKind: "sosbuzz", amount: 380, payoutGross: 400 })])).toEqual({ recorded: 1000, received: 400, remaining: 600 });
  expect(saweriaStatus([100], [cash({ amount: 500 })]).remaining).toBe(0);
});

it("akun yang belum ditarik semua, sisa terbesar di atas", () => {
  const row = (accountId: string | null, difference: number | null) => ({ accountId, username: "", hosts: 1, liveUsd: 0, estimated: 0, withdrawn: 0, paid: 0, difference });
  const rows = pendingWithdrawals([row("a", -5), row("b", 3), row("c", -9), row("d", 0), row(null, -7), row("e", null)]);
  expect(rows.map((r) => [r.accountId, r.remaining])).toEqual([["c", 9], ["a", 5]]);
});
