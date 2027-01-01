import { expect, it } from "vitest";
import { hostCost, hostResult, hostTotals, sortHosts } from "./host-result";

const row = (name: string, changes = {}) => hostResult({ hostId: name, name, present: 1, liveMin: 120, coins: 10, revenue: 1000, pay: 400, isPaid: false, ...changes });

it("potongan kasbon tidak mengurangi biaya gaji, dan gaji minus dianggap nol", () => {
  expect([hostCost({ net: 300, advance: 100 }), hostCost({ net: -50, advance: 0 })]).toEqual([400, 0]);
});

it("hasil, porsi gaji, dan omzet per jam", () => {
  expect(row("a")).toMatchObject({ result: 600, payShare: 40, perHour: 500 });
  expect(row("a", { revenue: 0, liveMin: 0 })).toMatchObject({ result: -400, payShare: null, perHour: null });
  expect(row("a", { revenue: null })).toMatchObject({ result: null, payShare: null, perHour: null });
});

it("total dihitung dari jumlahnya, bukan rata-rata persennya", () => {
  expect(hostTotals([row("a"), row("b", { revenue: 3000, pay: 600 })])).toMatchObject({ revenue: 4000, pay: 1000, result: 3000, payShare: 25 });
  expect(hostTotals([row("a"), row("b", { pay: null })]).result).toBe(null);
});

it("yang belum bisa dihitung selalu di bawah", () => {
  const rows = [row("a", { pay: null }), row("b"), row("c", { pay: 900 })];
  expect(sortHosts(rows, "result", "desc").map((r) => r.name)).toEqual(["b", "c", "a"]);
  expect(sortHosts(rows, "result", "asc").map((r) => r.name)).toEqual(["c", "b", "a"]);
});
