import { describe, expect, it } from "vitest";
import { incompleteReason, latenessMinutes, totalCoins, totalDuration, totalUsd, validateSession } from "./session";
import { account, session } from "./test-helpers";

const two = [account(), account({ slot: 2, accountId: "a2", durationMin: 60, coins: 500, usd: 2 })];

describe("terlambat", () => {
  it.each([
    ["telat biasa", 360, 370, 10],
    ["tepat waktu", 360, 360, 0],
    ["datang lebih awal", 360, 340, 0],
    ["lewat tengah malam", 1430, 10, 20],
    ["jadwal 0:00, datang sebelum tengah malam", 0, 1430, 0],
    ["11 jam 59 menit masih telat", 0, 719, 719],
    ["12 jam dianggap lebih awal", 0, 720, 0],
    ["jadwal kosong", null, 370, 0],
    ["jam masuk kosong", 360, null, 0],
  ])("%s", (_, scheduleMin, checkInMin, expected) => {
    expect(latenessMinutes({ scheduleMin, checkInMin })).toBe(expected);
  });
});

it("menjumlahkan dua akun", () => {
  const s = session({ accounts: two });
  expect([totalCoins(s), totalDuration(s), totalUsd(s)]).toEqual([1500, 545, 6]);
});

describe("data belum lengkap", () => {
  it.each([
    ["Status kosong", session({ status: null })],
    ["Jam masuk kosong", session({ checkInMin: null })],
    ["Durasi kosong", session({ accounts: [account({ durationMin: null })] })],
    ["Tidak hadir, tapi ada koin", session({ status: "LIBUR" })],
    ["Akun kosong", session({ accounts: [account({ accountId: null })] })],
    [null, session()],
    [null, session({ status: "SAKIT", checkInMin: null, accounts: [] })],
  ])("%s", (expected, s) => expect(incompleteReason(s)).toBe(expected));
});

describe("validasi input baru", () => {
  it("menerima sesi yang benar", () => {
    expect(validateSession(session({ accounts: two }))).toEqual([]);
    expect(validateSession(session({ status: "LIBUR", checkInMin: null, accounts: [] }))).toEqual([]);
  });

  it.each([
    ["akun sama", session({ accounts: [account(), account({ slot: 2 })] }), "tidak boleh sama"],
    ["tanpa jam masuk", session({ checkInMin: null }), "jam masuk"],
    ["tanpa durasi", session({ accounts: [account({ durationMin: null })] }), "durasi"],
    ["tanpa akun", session({ accounts: [] }), "pilih akun"],
    ["koin minus", session({ accounts: [account({ coins: -5 })] }), "koin"],
    ["koin pecahan", session({ accounts: [account({ coins: 1.5 })] }), "koin"],
    ["USD bukan angka", session({ accounts: [account({ usd: Number.NaN })] }), "USD"],
    ["libur tapi ada koin", session({ status: "LIBUR", checkInMin: null }), "tidak hadir"],
    ["tanpa status", session({ status: null }), "pilih status"],
    ["tanggal salah", session({ date: "2026-02-30" }), "tanggal"],
  ])("menolak %s", (_, s, message) => expect(validateSession(s).join("; ")).toContain(message));
});