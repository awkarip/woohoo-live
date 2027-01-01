import { describe, expect, it } from "vitest";
import { debtCategories, debtPaid, debtProblem, debtRemaining, debtState, debtTotals, sortDebts, daysLate, debtAging, debtPayments } from "./debt";
import { cash, debt } from "./test-helpers";

const TODAY = "2026-12-20";
const money = (type: "income" | "expense", amount: number) => cash({ type, amount });

describe("sisa tagihan", () => {
  it("piutang dan kasbon berkurang oleh uang masuk, hutang oleh uang keluar", () => {
    expect(debtRemaining(debt({ movements: [money("income", 300)] }))).toBe(700);
    expect(debtRemaining(debt({ kind: "advance", movements: [money("expense", 1000), money("income", 400)] }))).toBe(600);
    expect(debtRemaining(debt({ kind: "payable", movements: [money("income", 1000), money("expense", 250)] }))).toBe(750);
    expect(debtPaid(debt({ movements: [cash({ qty: 2, amount: 100 })] }))).toBe(200);
  });

  it("statusnya mengikuti pembayaran dan jatuh tempo", () => {
    const states = [
      debt(),
      debt({ movements: [money("income", 1)] }),
      debt({ dueDate: "2026-12-19" }),
      debt({ dueDate: TODAY }),
      debt({ dueDate: "2026-12-19", movements: [money("income", 1000)] }),
      debt({ status: "BATAL" }),
    ].map((d) => debtState(d, TODAY));
    expect(states).toEqual(["BELUM DIBAYAR", "DICICIL", "LEWAT JATUH TEMPO", "BELUM DIBAYAR", "LUNAS", "BATAL"]);
  });

  it("total hanya menghitung yang belum lunas", () => {
    const list = [debt({ dueDate: "2026-12-01" }), debt({ movements: [money("income", 1000)] }), debt({ status: "BATAL" }), debt({ kind: "payable" })];
    expect(debtTotals(list, TODAY)).toEqual({
      receivable: { remaining: 1000, open: 1, overdue: 1 },
      payable: { remaining: 1000, open: 1, overdue: 0 },
      advance: { remaining: 0, open: 0, overdue: 0 },
    });
  });

  it("jatuh tempo terdekat di atas dan yang lunas di bawah", () => {
    const list = [
      debt({ id: "lunas", dueDate: "2026-12-01", movements: [money("income", 1000)] }),
      debt({ id: "tanpa" }),
      debt({ id: "dekat", dueDate: "2026-12-25" }),
    ];
    expect(sortDebts(list).map((d) => d.id)).toEqual(["dekat", "tanpa", "lunas"]);
  });
});

describe("aturan", () => {
  it("menolak kelebihan bayar, uang awal yang beda, dan membatalkan yang sudah dibayar", () => {
    expect(debtProblem(debt({ movements: [money("income", 1000)] }))).toBe(null);
    expect(debtProblem(debt({ movements: [money("income", 1001)] }))).toMatch(/melebihi/);
    expect(debtProblem(debt({ kind: "advance", movements: [money("expense", 999)] }))).toMatch(/harus sama/);
    expect(debtProblem(debt({ status: "BATAL", movements: [money("income", 1)] }))).toMatch(/dibatalkan/);
  });

  it("kasbon hanya memakai kategori tertutup di luar laba rugi", () => {
    const base = { id: "c", name: "c", type: "expense", groupName: "", isSensitive: true, inProfitLoss: false } as const;
    const list = [base, { ...base, id: "gaji", inProfitLoss: true }, { ...base, id: "umum", isSensitive: false }];
    expect(debtCategories(list, "advance", "expense").map((c) => c.id)).toEqual(["c"]);
    expect(debtCategories(list, "payable", "expense")).toHaveLength(3);
  });
});

describe("umur dan riwayat tagihan", () => {
  const today = "2026-12-31";
  const pay = (code: string, date: string, amount: number) => cash({ id: code, code, date, amount });

  it("hari lewat jatuh tempo, kosong kalau lunas atau tanpa jatuh tempo", () => {
    expect(daysLate(debt({ dueDate: "2026-12-28" }), today)).toBe(3);
    expect(daysLate(debt({ dueDate: "2027-01-05" }), today)).toBe(-5);
    expect(daysLate(debt(), today)).toBe(null);
    expect(daysLate(debt({ dueDate: "2026-12-28", movements: [pay("K1", "2026-12-20", 1000)] }), today)).toBe(null);
  });

  it("sisa dibagi menurut umurnya", () => {
    const debts = [debt(), debt({ dueDate: today }), debt({ dueDate: "2026-12-01", movements: [pay("K1", "2026-12-20", 400)] }), debt({ dueDate: "2026-11-30" }), debt({ status: "BATAL" })];
    expect(debtAging(debts, today)).toEqual({ noDueDate: 1000, notDue: 1000, late30: 600, lateMore: 1000 });
  });

  it("riwayat urut tanggal dengan sisa berjalan, uang awal tidak ikut", () => {
    const movements = [pay("K9", "2026-12-20", 300), pay("K2", "2026-12-05", 200), cash({ type: "expense", amount: 1000 })];
    expect(debtPayments(debt({ kind: "advance", movements })).map((p) => [p.transaction.code, p.remaining])).toEqual([["K2", 800], ["K9", 500]]);
  });
});
