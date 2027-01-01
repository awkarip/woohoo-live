import { expect, it } from "vitest";
import { cash } from "./test-helpers";
import { lastWallets, parseWithdrawals, type WithdrawalRow } from "./withdrawal";

const accounts = ["alya", "citra"].map((id) => ({ id, code: "", username: `${id}.live`, status: "AKTIF" as const, note: "" }));
const row = (changes: Partial<WithdrawalRow>): WithdrawalRow => ({ accountId: "alya", walletId: "w1", gross: "", received: "", ...changes });
const parse = (rows: WithdrawalRow[], changes = {}) => parseWithdrawals({ kind: "gift", month: "2026-12", date: "2026-12-31", categoryId: "c1", rows, ...changes }, accounts, "Tarik koin");

it("tiap baris punya rekening sendiri, satu akun boleh dipecah, dan yang kosong dilewati", () => {
  const result = parse([row({ received: "2jt", gross: "2.006.500" }), row({}), row({ accountId: "citra", received: "500rb" }), row({ accountId: "citra", received: "500rb", walletId: "w2" })]);
  expect(result.ok && result.value.map((c) => [c.description, c.walletId, c.amount, c.payoutGross, c.payoutAccountId, c.payoutMonth])).toEqual([
    ["Tarik koin @alya.live", "w1", 2_000_000, 2_006_500, "alya", "2026-12"],
    ["Tarik koin @citra.live", "w1", 500_000, null, "citra", "2026-12"],
    ["Tarik koin @citra.live", "w2", 500_000, null, "citra", "2026-12"],
  ]);
});

it("satu baris salah membatalkan semuanya dan menyebut akunnya", () => {
  const good = row({ received: "1jt" });
  const error = (rows: WithdrawalRow[], changes = {}) => {
    const result = parse(rows, changes);
    return result.ok ? "" : result.error;
  };
  expect(error([good, row({ accountId: "citra", received: "abc" })])).toMatch(/^@citra.live: Nominal harus angka/);
  expect(error([good, row({ accountId: "citra", gross: "1jt" })])).toBe("@citra.live: isi uang yang diterima.");
  expect(error([row({ received: "2jt", gross: "1jt" })])).toMatch(/sebelum potongan/);
  expect(error([row({ received: "2jt", walletId: "" })])).toMatch(/Pilih rekening/);
  expect(error([row({ received: "2jt", accountId: "x" })])).toMatch(/tidak dikenal/);
  expect(error([row({})])).toMatch(/minimal satu/);
  expect(error([good], { kind: "commission" })).toMatch(/jenis/);
  expect(error(Array.from({ length: 201 }, () => good))).toMatch(/200/);
});

it("mengingat rekening terakhir tiap akun", () => {
  const taken = (code: string, date: string, payoutAccountId: string | null, walletId: string) => cash({ code, date, payoutAccountId, walletId });
  const list = [taken("K0010", "2026-12-05", "alya", "w3"), taken("K0009", "2026-12-05", "alya", "w2"), taken("K0001", "2026-11-01", "citra", "w1"), taken("K0011", "2026-12-09", null, "w9")];
  expect(lastWallets(list)).toEqual({ alya: "w3", citra: "w1" });
});
