import type { CashTransaction, LiveSession, SessionAccount } from "./types";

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
  ...changes,
});