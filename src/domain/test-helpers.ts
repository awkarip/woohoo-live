import type { CashTransaction, Debt, LiveSession, SessionAccount } from "./types";

export const account = (changes: Partial<SessionAccount> = {}): SessionAccount => ({
  slot: 1,
  accountId: "a1",
  durationMin: 485,
  coins: 1000,
  usd: 4,
  violation: "",
  ...changes,
});

export const session = (changes: Partial<LiveSession> = {}): LiveSession => ({
  id: "s1",
  code: "S0001",
  date: "2026-12-01",
  hostId: "h1",
  status: "HADIR",
  scheduleMin: 360,
  checkInMin: 370,
  note: "",
  accounts: [account()],
  review: null,
  ...changes,
});

export const cash = (changes: Partial<CashTransaction> = {}): CashTransaction => ({
  id: "k1",
  code: "K0001",
  date: "2026-12-01",
  description: "contoh",
  categoryId: "c1",
  type: "income",
  qty: 1,
  amount: 1000,
  walletId: "w1",
  payee: "",
  reference: "",
  note: "",
  debtId: null,
  payoutMonth: null,
  payoutUsd: null, payoutKind: null, payoutGross: null, payoutAccountId: null,
  investorId: null,
  items: [],
  hasReceipt: false,
  fromSlip: false,
  ...changes,
});

export const debt = (changes: Partial<Debt> = {}): Debt => ({
  id: "d1",
  code: "P0001",
  kind: "receivable",
  hostId: null,
  staffId: null,
  party: "Brand",
  date: "2026-12-01",
  dueDate: null,
  amount: 1000,
  note: "",
  status: "AKTIF",
  movements: [],
  ...changes,
});