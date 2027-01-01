import { describe, expect, it } from "vitest";
import { findSameCash, parseBalance, parseCash, parseCategory, parseDebt, parseRate, parseTransfer, parseWallet, type Checked } from "./finance-input";
import { cash } from "./test-helpers";

const valueOf = <T,>(result: Checked<T>) => (result.ok ? result.value : "ditolak");
const form = { date: "2026-12-01", categoryId: "c1", description: " Beli lampu ", qty: "", amount: "124.300", walletId: "w1", payee: " Toko Lampu ", reference: "", note: "", payoutMonth: "", payoutUsd: "", payoutKind: "", payoutGross: "", payoutAccountId: "" };

describe("kas", () => {
  it("qty kosong dianggap 1", () => {
    expect(valueOf(parseCash(form))).toEqual({ date: "2026-12-01", categoryId: "c1", description: "Beli lampu", qty: 1, amount: 124300, walletId: "w1", payee: "Toko Lampu", reference: "", note: "", payoutMonth: null, payoutUsd: null, payoutKind: null, payoutGross: null, payoutAccountId: null });
  });

  it.each([
    ["tanggal", { date: "2026-02-30" }],
    ["kategori", { categoryId: "" }],
    ["rekening", { walletId: "" }],
    ["USD", { payoutKind: "gift", payoutMonth: "2026-11", payoutUsd: "1.500" }],
    ["USD", { payoutKind: "gift", payoutMonth: "2026-11", payoutUsd: "0" }],
    ["bulan live", { payoutKind: "gift", payoutUsd: "12,5" }],
    ["jenis uang", { payoutKind: "bonus", payoutMonth: "2026-11" }],
    ["sebelum potongan", { payoutKind: "gift", payoutMonth: "2026-11", payoutGross: "124.299" }],
    ["Nominal", { payoutKind: "gift", payoutMonth: "2026-11", payoutGross: "abc" }],
    ["bulan live", { payoutKind: "gift", payoutMonth: "2026-13" }],
    ["Penerima", { payee: "x".repeat(101) }],
    ["Catatan", { note: "x".repeat(301) }],
    ["Nomor bukti", { reference: "x".repeat(101) }],
    ["keterangan", { description: "  " }],
    ["Qty", { qty: "0" }],
    ["Qty", { qty: "1.500" }],
    ["Qty", { qty: "1,234" }],
    ["Nominal", { amount: "" }],
    ["Nominal", { amount: "0" }],
    ["Nominal", { amount: "-5" }],
    ["Nominal", { amount: "12,5" }],
    ["Nominal", { amount: "9999999999999" }],
  ])("menolak %s yang salah: %j", (word, changes) => {
    const result = parseCash({ ...form, ...changes });
    expect(result.ok ? "" : result.error.toLowerCase()).toContain(word.toLowerCase());
  });

  it("menemukan transaksi yang mungkin tercatat dua kali", () => {
    const input = { date: "2026-12-01", categoryId: "c1", description: "lain", qty: 2, amount: 500, walletId: "w1", payee: "", reference: "", note: "", payoutMonth: null, payoutUsd: null, payoutKind: null, payoutGross: null, payoutAccountId: null };
    const existing = cash({ id: "k9", amount: 1000 });
    expect(findSameCash(input, null, [existing])?.id).toBe("k9");
    expect(findSameCash(input, "k9", [existing])).toBeUndefined();
    expect(findSameCash({ ...input, date: "2026-12-02" }, null, [existing])).toBeUndefined();
  });
});

it.each([["16.500", 16500], ["16500", 16500], ["16.500,50", 16500.5], ["16,5", "ditolak"], ["165000", "ditolak"], ["", "ditolak"], ["-16500", "ditolak"], ["abc", "ditolak"]])(
  "kurs %s",
  (text, expected) => expect(valueOf(parseRate(text))).toBe(expected),
);

it.each([["4.321.050", 4321050], ["-1.234.567", -1234567], ["\u22121.234.567", -1234567], ["0", 0], ["-0", 0], ["", "ditolak"], ["1,5", "ditolak"], ["--5", "ditolak"]])(
  "saldo %s",
  (text, expected) => expect(valueOf(parseBalance(text))).toBe(expected),
);

describe("transfer", () => {
  const transfer = { date: "2026-12-01", fromId: "w1", toId: "w2", amount: "1.500.000", note: " Isi kas " };

  it("membaca isian yang benar", () => {
    expect(valueOf(parseTransfer(transfer))).toEqual({ ...transfer, amount: 1500000, note: "Isi kas" });
  });

  it.each([{ date: "" }, { fromId: "" }, { toId: "" }, { toId: "w1" }, { amount: "0" }, { amount: "1,5" }])("menolak %j", (changes) => {
    expect(parseTransfer({ ...transfer, ...changes }).ok).toBe(false);
  });
});

describe("rekening dan kategori", () => {
  it("rekening butuh nama dan jenis yang dikenal", () => {
    const wallet = { name: " Bank ", type: "bank", status: "AKTIF" };
    expect(valueOf(parseWallet(wallet))).toEqual({ name: "Bank", type: "bank", status: "AKTIF" });
    expect(parseWallet({ ...wallet, name: " " }).ok).toBe(false);
    expect(parseWallet({ ...wallet, type: "emas" }).ok).toBe(false);
  });

  it("kategori menolak pilihan akses yang tidak jelas", () => {
    const category = { name: "Gaji", groupName: "SDM", type: "expense", isSensitive: "yes", inProfitLoss: "yes" };
    expect(valueOf(parseCategory(category))).toEqual({ ...category, isSensitive: true, inProfitLoss: true });
    expect(parseCategory({ ...category, isSensitive: "" }).ok).toBe(false);
    expect(parseCategory({ ...category, inProfitLoss: "" }).ok).toBe(false);
    expect(parseCategory({ ...category, type: "" }).ok).toBe(false);
  });
});

it("pencairan menyimpan bulan live dan USD", () => {
  expect(valueOf(parseCash({ ...form, payoutKind: "gift", payoutMonth: "2026-11", payoutUsd: "1.234,56" }))).toMatchObject({ payoutMonth: "2026-11", payoutUsd: 1234.56 });
});

describe("tagihan", () => {
  const debt = { kind: "advance", hostId: "h1", staffId: "", party: "", date: "2026-12-01", dueDate: "", amount: "500.000", note: "", status: "AKTIF" };

  it("kasbon memakai host atau nama", () => {
    expect(valueOf(parseDebt(debt))).toEqual({ ...debt, staffId: null, dueDate: null, amount: 500000 });
    expect(parseDebt({ ...debt, hostId: "", party: "Staf" }).ok).toBe(true);
    expect(parseDebt({ ...debt, party: "Staf" }).ok).toBe(false);
    expect(valueOf(parseDebt({ ...debt, hostId: "", staffId: "s1" }))).toMatchObject({ hostId: null, staffId: "s1" });
    expect(parseDebt({ ...debt, hostId: "", staffId: "s1", party: "Staf" }).ok).toBe(false);
  });

  it("host diabaikan untuk piutang dan hutang", () => {
    expect(valueOf(parseDebt({ ...debt, kind: "payable", party: "Vendor" }))).toMatchObject({ hostId: null, party: "Vendor" });
    expect(parseDebt({ ...debt, kind: "payable" }).ok).toBe(false);
  });

  it.each([{ kind: "x" }, { date: "" }, { dueDate: "2026-11-30" }, { amount: "0" }, { hostId: "" }])("menolak %j", (changes) => {
    expect(parseDebt({ ...debt, ...changes }).ok).toBe(false);
  });
});

it("jenis pencairan: komisi tidak punya akun, dan keduanya hilang kalau bulan live dikosongkan", () => {
  const payout = { ...form, payoutKind: "gift", payoutMonth: "2026-11", payoutAccountId: "a1", payoutGross: "130.000" };
  expect(valueOf(parseCash(payout))).toMatchObject({ payoutKind: "gift", payoutAccountId: "a1", payoutGross: 130000, amount: 124300 });
  expect(valueOf(parseCash({ ...payout, payoutKind: "commission" }))).toMatchObject({ payoutKind: "commission", payoutAccountId: null });
  expect(valueOf(parseCash({ ...payout, payoutKind: "" }))).toMatchObject({ payoutKind: null, payoutMonth: null, payoutGross: null, payoutAccountId: null });
});

it("dua akun dengan jumlah sama tidak dianggap tercatat dua kali", () => {
  const parsed = parseCash({ ...form, payoutKind: "gift", payoutMonth: "2026-11", payoutAccountId: "a1" });
  if (!parsed.ok) throw new Error(parsed.error);
  const input = parsed.value;
  const existing = (payoutAccountId: string | null) => [{ ...input, payoutAccountId, id: "k1", code: "K1", type: "income" as const, debtId: null, investorId: null, items: [], hasReceipt: false, fromSlip: false }];
  expect(findSameCash(input, null, existing("a2"))).toBeUndefined();
  expect(findSameCash(input, null, existing("a1"))?.id).toBe("k1");
  expect(findSameCash(input, null, existing(null))?.id).toBe("k1");
});
