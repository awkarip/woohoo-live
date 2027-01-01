import { describe, expect, it } from "vitest";
import { canBulkApprove, incompleteReason, latenessMinutes, totalCoins, totalDuration, totalUsd, usdProblem, validateSession } from "./session";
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

describe("USD tidak sebanding dengan koin", () => {
  it.each([
    ["40% dari koin", 3000, 12, "", true],
    ["sedikit lebih rendah", 2000, 7.9, "39,5%", true],
    ["koin sangat sedikit, USD belum diisi", 7, 0, "", true],
    ["tidak ada hasil", 0, 0, "", true],
    ["turun separuh karena pelanggaran 20%", 4000, 8, "20%", true],
    ["beberapa persen, dipakai yang terkecil", 1700, 3.2, "20%+19,50%", true],
    ["turun separuh tanpa keterangan", 4000, 8, "", false],
    ["pelanggaran tidak membuat USD lebih besar", 40, 0.6, "38%", false],
    ["salah ketik koma", 3000, 120, "", false],
    ["USD lupa diisi", 3000, 0, "", false],
    ["USD ada tapi koin kosong", 0, 12, "", false],
  ])("%s", (_, coins, usd, violation, isFine) => expect(usdProblem({ coins, usd, violation }) === null).toBe(isFine));

  it("tidak ikut disetujui sekaligus", () => {
    expect(canBulkApprove(session())).toBe(true);
    expect(canBulkApprove(session({ accounts: [account({ usd: 40 })] }))).toBe(false);
    expect(canBulkApprove(session({ status: null }))).toBe(false);
  });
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