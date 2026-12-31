import { describe, expect, it } from "vitest";
import { buildRecap, coinsPerHour, recapTotals, sortRecap } from "./recap";
import { account, session } from "./test-helpers";

const sessions = [
  session({ accounts: [account(), account({ slot: 2, accountId: "a2", durationMin: 60, coins: 500, usd: 2 })] }),
  session({ hostId: "h2", status: "SAKIT", checkInMin: null, accounts: [account({ durationMin: null, coins: 0, usd: 0 })] }),
  session({ hostId: "h2", date: "2026-12-02", status: "LIBUR", checkInMin: null, accounts: [account({ durationMin: null, coins: 70, usd: 0 })] }),
];

describe("rekap", () => {
  it("dua akun dalam satu sesi tetap dihitung satu hari hadir", () => {
    const [h1] = buildRecap(sessions, "host");
    expect(h1).toEqual({ key: "h1", present: 1, absent: 0, lateMin: 10, durationMin: 545, coins: 1500, usd: 6 });
  });

  it("libur tidak dihitung absen, sakit dihitung", () => {
    expect(buildRecap(sessions, "host")[1]).toMatchObject({ key: "h2", present: 0, absent: 1, coins: 70 });
  });

  it("total koin sama di ketiga tampilan", () => {
    const totals = (["host", "account", "day"] as const).map((view) => recapTotals(buildRecap(sessions, view)).coins);
    expect(totals).toEqual([1570, 1570, 1570]);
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