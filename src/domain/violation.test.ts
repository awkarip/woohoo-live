import { describe, expect, it } from "vitest";
import { account, session } from "./test-helpers";
import { groupViolations, listViolations, violationTotals } from "./violation";

const sessions = [
  session({ accounts: [account({ coins: 1000, usd: 3.5, violation: "39%+39,50%" }), account({ slot: 2, accountId: "a2", violation: "" })] }),
  session({ id: "s2", date: "2026-12-03", hostId: "h2", accounts: [account({ coins: 1000, usd: 2, violation: " 20% " })] }),
  session({ id: "s3", date: "2026-12-02", hostId: "h2", accounts: [account({ accountId: null, coins: 100, usd: 5, violation: "Musik" })] }),
  session({ id: "s4", date: "2026-12-02", accounts: [account({ violation: "  " })] }),
];
const rows = listViolations(sessions);

describe("pelanggaran", () => {
  it("hanya akun yang kena, yang terbaru di atas", () => {
    expect(rows.map((r) => r.key)).toEqual(["s2-1", "s3-1", "s1-1"]);
    expect(rows[0]).toMatchObject({ hostId: "h2", accountId: "a1", violation: "20%", times: 1, lostUsd: 2 });
  });

  it("tanda + berarti lebih dari sekali dalam satu live", () => {
    expect(rows[2]).toMatchObject({ times: 2, lostUsd: 0.5 });
  });

  it("USD yang lebih besar dari normal tidak mengurangi selisih", () => {
    expect(rows[1]?.lostUsd).toBe(0);
    expect(violationTotals(rows)).toEqual({ lives: 3, times: 4, lostUsd: 2.5 });
  });

  it("dikelompokkan per host dan per akun", () => {
    expect(groupViolations(rows, "host")).toEqual([
      { key: "h2", lives: 2, times: 2, lostUsd: 2 },
      { key: "h1", lives: 1, times: 2, lostUsd: 0.5 },
    ]);
    expect(groupViolations(rows, "account").map((g) => [g.key, g.times])).toEqual([["a1", 3], ["", 1]]);
  });

  it("kosong kalau tidak ada pelanggaran", () => {
    expect(violationTotals(listViolations([session()]))).toEqual({ lives: 0, times: 0, lostUsd: 0 });
  });
});
