import { describe, expect, it } from "vitest";
import { buildBackstageRows, findHeader, groupBackstage, guessColumns, parseCount, parseLiveTime, readBackstage } from "./backstage";
import { buildAccountPayouts } from "./payout";
import { account, cash, session } from "./test-helpers";

const HEADER = ["Creator", "Joined time", "Fan Club total Diamonds", "Total Diamonds", "Total Diamonds vs. last month", "LIVE duration", "Valid go LIVE days"];

describe("kolom", () => {
  it("dikenali dalam bahasa Inggris dan Indonesia, tanpa tertukar kolom pembanding", () => {
    expect(guessColumns(HEADER)).toEqual({ username: 0, diamonds: 3, liveMin: 5, days: 6 });
    expect(guessColumns(["Nama pengguna", "Berlian", "Durasi LIVE", "Hari LIVE valid"])).toEqual({ username: 0, diamonds: 1, liveMin: 2, days: 3 });
    expect(guessColumns(["Creator", "Creator's username", "Diamonds"])).toEqual({ username: 1, diamonds: 2, liveMin: null, days: null });
    expect(guessColumns(["a", "b"])).toEqual({ username: null, diamonds: null, liveMin: null, days: null });
  });

  it("judul di atas tabel dilewati", () => {
    expect(findHeader([["Creator data"], [], HEADER])).toBe(2);
    expect(findHeader([["x"], ["y"]])).toBe(0);
  });
});

it.each([["1,234,567", 1234567], ["1.234", 1234], ["250", 250], [99, 99], ["-", 0], [undefined, 0], ["1.2K", null], ["1.5", null], [1.5, null], [-1, null]])("berlian %j", (text, expected) => {
  expect(parseCount(text)).toBe(expected);
});

it.each([
  ["12h 30m", "", 750], ["12 jam 30 menit", "", 750], ["12:30:59", "", 750], ["1d 2h", "", 1560], ["45m 50s", "", 45], ["12.5", "LIVE duration (h)", 750],
  [90, "LIVE duration (min)", 90], ["-", "", 0], ["12x", "", null], ["sekitar 3h", "", null],
])("durasi %j", (text, header, expected) => {
  expect(parseLiveTime(text, header)).toBe(expected);
});

it("membaca tabel, dan baris yang rusak dilaporkan, bukan ditebak", () => {
  const row = (name: string, diamonds: string | number, time = "1h", days: string | number = 2) => [name, "", 1, diamonds, 5, time, days];
  const table = [HEADER, row("@Alya.Live", "1,000"), row("mira", "1.2K"), [], row("alya.live", 7), row("bunga", 5, "abc"), row("citra", 5, "1h", 40), row("nama orang", 5)];
  const { results, problems } = readBackstage(table, 0, guessColumns(HEADER));
  expect(results).toEqual([{ username: "alya.live", diamonds: 1000, liveMin: 60, days: 2 }]);
  expect(problems.map((p) => p.row)).toEqual([3, 5, 6, 7, 8]);
  expect(readBackstage([["u", "d"], ["alya", 3]], 0, { username: 0, diamonds: 1, liveMin: null, days: null }).results).toEqual([{ username: "alya", diamonds: 3, liveMin: null, days: null }]);
});

it("memisahkan akun agensi, host luar, dan yang belum dikenal", () => {
  const result = (username: string, diamonds = 1) => ({ username, diamonds, liveMin: 0, days: 0 });
  const owned = (username: string, status: "AKTIF" | "NONAKTIF") => ({ id: username, code: "", username, status, note: "" });
  const creator = (username: string) => ({ id: username, code: "", name: username, username, agentId: null, note: "", status: "AKTIF" as const });
  const groups = groupBackstage(["own", "old", "left", "out", "own_"].map((name) => result(name)), [owned("own", "AKTIF"), owned("old", "NONAKTIF"), owned("left", "NONAKTIF")], [creator("out"), creator("left")]);
  const names = (list: { username: string }[]) => list.map((r) => r.username);
  expect([names(groups.accounts), names(groups.creators), names(groups.unknown)]).toEqual([["old", "own"], ["left", "out"], ["own_"]]);
});

it("menaruh hasil Backstage di samping Input Live dan uang yang ditarik", () => {
  const accounts = ["a", "b", "c", "d"].map((id) => ({ id, code: "", username: id, status: "AKTIF" as const, note: "" }));
  const sessions = [session({ accounts: [account({ accountId: "a", coins: 90, usd: 1 })] }), session({ accounts: [account({ accountId: "b", coins: 20, usd: 1 })] })];
  const gifts = [cash({ type: "income", payoutKind: "gift", payoutMonth: "2026-12", payoutAccountId: "a", amount: 7, payoutGross: 8 })];
  const results = [{ username: "a", diamonds: 100, liveMin: 60, days: 1 }, { username: "c", diamonds: 5, liveMin: 0, days: 0 }];
  const rows = (rate: number | null) => buildBackstageRows(results, sessions, buildAccountPayouts(sessions, gifts, accounts, rate), accounts);
  expect(rows(10).map((r) => [r.username, r.result?.diamonds ?? null, r.coins, r.withdrawn, r.remaining])).toEqual([["a", 100, 90, 8, 2], ["c", 5, 0, 0, 0], ["b", null, 20, 0, 10]]);
  expect(rows(null)[0]?.remaining).toBe(null);
});
