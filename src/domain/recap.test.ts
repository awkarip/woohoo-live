import { describe, expect, it } from "vitest";
import { addPreviousCoins, buildRecap, coinsPerHour, recapTotals, sortRecap } from "./recap";
import { account, session } from "./test-helpers";

const sessions = [
  session({ accounts: [account(), account({ slot: 2, accountId: "a2", durationMin: 60, coins: 500, usd: 2 })] }),
  session({ hostId: "h2", status: "SAKIT", checkInMin: null, accounts: [account({ durationMin: null, coins: 0, usd: 0 })] }),
  session({ hostId: "h2", date: "2026-12-02", status: "LIBUR", checkInMin: null, accounts: [account({ durationMin: null, coins: 70, usd: 0 })] }),
];

describe("rekap", () => {
  it("dua akun dalam satu sesi tetap dihitung satu hari hadir", () => {
    const [h1] = buildRecap(sessions, "host");
    expect(h1).toEqual({ key: "h1", present: 1, sick: 0, leave: 0, off: 0, absent: 0, lateMin: 10, durationMin: 545, coins: 1500, usd: 6, previousCoins: 0 });
  });

  it("status tidak hadir dihitung terpisah", () => {
    const extra = (["IZIN", "TANPA KETERANGAN", "RESIGN"] as const).map((status) => session({ hostId: "h2", status, checkInMin: null, accounts: [] }));
    expect(buildRecap([...sessions, ...extra], "host")[1]).toMatchObject({ key: "h2", present: 0, sick: 1, leave: 1, off: 1, absent: 1, coins: 70 });
  });

  it("total koin sama di ketiga tampilan", () => {
    const totals = (["host", "account", "day"] as const).map((view) => recapTotals(buildRecap(sessions, view)).coins);
    expect(totals).toEqual([1570, 1570, 1570]);
  });

  it("koin bulan lalu ikut host yang sekarang tidak live", () => {
    const previous = buildRecap([session({ accounts: [account({ coins: 300 })] }), session({ hostId: "h3", accounts: [account({ coins: 40 })] })], "host");
    const rows = addPreviousCoins(buildRecap(sessions, "host"), previous);
    expect(rows.map((r) => [r.key, r.coins, r.previousCoins])).toEqual([["h1", 1500, 300], ["h2", 70, 0], ["h3", 0, 40]]);
    expect(recapTotals(rows).previousCoins).toBe(340);
  });

  it("koin per jam kosong kalau tidak ada durasi", () => {
    expect(coinsPerHour({ coins: 100, durationMin: 30 })).toBe(200);
    expect(coinsPerHour({ coins: 100, durationMin: 0 })).toBe(null);
  });

  it("baris tanpa koin per jam selalu di bawah", () => {
    const rows = buildRecap(sessions, "host");
    const keys = (direction: "asc" | "desc") => sortRecap(rows, "coinsPerHour", direction, (k) => k).map((r) => r.key);
    expect(keys("asc")).toEqual(["h1", "h2"]);
    expect(keys("desc")).toEqual(["h1", "h2"]);
  });
});