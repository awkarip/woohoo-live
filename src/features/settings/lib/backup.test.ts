import { describe, expect, it } from "vitest";
import { backupSheets, type BackupData } from "./backup-sheets";
import { backupYears } from "./backup-years";

const EMPTY: BackupData = { hosts: [], accounts: [], staff: [], categories: [], wallets: [], rates: [], debts: [], sessions: [], cash: [], transfers: [], schedules: [], payslips: [], staffPayslips: [] };

it("backupYears mengurutkan dari tahun terbaru", () => {
  expect(backupYears("2025-11", "2027-01")).toEqual(["2027", "2026", "2025"]);
  expect(backupYears("2026-10", "2026-12")).toEqual(["2026"]);
});

describe("backupSheets", () => {
  it("live dengan dua akun menjadi dua baris, dan yang libur tetap satu baris", () => {
    const base = { id: "s", code: "S1", date: "2026-10-01", hostId: "h1", status: "HADIR" as const, scheduleMin: 420, checkInMin: 425, note: "", review: null };
    const account = { slot: 1 as const, accountId: null, durationMin: 60, coins: 10, usd: 1, violation: "" };
    const sheets = backupSheets({
      ...EMPTY,
      hosts: [{ id: "h1", code: "H01", name: "ALYA", type: "KONTRAK", status: "AKTIF", note: "" }],
      sessions: [{ ...base, accounts: [account, { ...account, slot: 2, coins: 20 }] }, { ...base, status: "LIBUR", accounts: [] }],
    });
    const live = sheets.find((s) => s.name === "Live");
    expect(live?.rows.map((r) => [r[1], r[3], r[7]])).toEqual([["ALYA", "7:00", 10], ["ALYA", "7:00", 20], ["ALYA", "7:00", null]]);
  });
});
