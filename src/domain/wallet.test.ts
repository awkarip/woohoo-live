import { describe, expect, it } from "vitest";
import { openingBalanceFor } from "./finance";
import { cash } from "./test-helpers";
import type { Wallet, WalletTransfer } from "./types";
import { applyMovements, buildLedger, openingBalances, totalBalance, visibleWallets } from "./wallet";

const wallets: Wallet[] = [
  { id: "w1", name: "Kas", type: "cash", status: "AKTIF", isDefault: true },
  { id: "w2", name: "Bank", type: "bank", status: "NONAKTIF", isDefault: false },
];
const transfer = (changes: Partial<WalletTransfer> = {}): WalletTransfer => ({
  id: "t1", code: "T0001", date: "2026-11-05", fromId: "w1", toId: "w2", amount: 400, note: "", ...changes,
});
const opening = { month: "2026-11", amount: 100 };
const list = [
  cash({ id: "k1", date: "2026-11-01", amount: 1000 }),
  cash({ id: "k2", code: "K0002", date: "2026-11-30", type: "expense", qty: 2, amount: 50, walletId: "w2" }),
  cash({ id: "k3", code: "K0003", date: "2026-12-01", amount: 700 }),
];

describe("saldo rekening", () => {
  it("saldo awal hanya di rekening utama, dan bulan lama ikut dihitung", () => {
    expect([...openingBalances("2026-11", opening, wallets, list, [transfer()])]).toEqual([["w1", 100], ["w2", 0]]);
    expect([...openingBalances("2026-12", opening, wallets, list, [transfer()])]).toEqual([["w1", 700], ["w2", 300]]);
    expect(openingBalances("2026-10", opening, wallets, list, []).size).toBe(0);
  });

  it("jumlahnya sama dengan saldo agensi", () => {
    expect(totalBalance(openingBalances("2026-12", opening, wallets, list, [transfer()]))).toBe(openingBalanceFor("2026-12", opening, list));
  });

  it("transfer tidak mengubah total dan data asal tidak ikut berubah", () => {
    const start = new Map([["w1", 500], ["w2", 0]]);
    expect(totalBalance(applyMovements(start, [], [transfer()]))).toBe(500);
    expect(start.get("w1")).toBe(500);
  });

  it("rekening nonaktif hilang setelah kosong", () => {
    expect(visibleWallets(wallets, new Map([["w2", 5]]))).toHaveLength(2);
    expect(visibleWallets(wallets, new Map([["w2", 0]]))).toHaveLength(1);
  });
});

describe("buku kas", () => {
  const start = new Map([["w1", 100], ["w2", 0]]);
  const input = { wallets, start, cash: list.slice(0, 2), transfers: [transfer()] };

  it("satu rekening memuat transfer dan saldo berjalan", () => {
    const ledger = buildLedger({ ...input, walletId: "w2" });
    expect(ledger.rows.map((r) => [r.title, r.amount, r.balance])).toEqual([["Transfer dari Kas", 400, 400], ["contoh", -100, 300]]);
    expect([ledger.opening, ledger.moneyIn, ledger.moneyOut, ledger.closing]).toEqual([0, 400, 100, 300]);
  });

  it("semua rekening tidak menghitung transfer sebagai uang masuk atau keluar", () => {
    const ledger = buildLedger({ ...input, walletId: null });
    expect([ledger.opening, ledger.moneyIn, ledger.moneyOut, ledger.closing]).toEqual([100, 1000, 100, 1000]);
  });

  it("tanpa saldo awal, saldo tidak ditampilkan sebagai nol", () => {
    const ledger = buildLedger({ ...input, walletId: "w1", start: new Map() });
    expect([ledger.opening, ledger.closing, ledger.rows[0]?.balance]).toEqual([null, null, null]);
    expect(ledger.moneyIn).toBe(1000);
  });
});
