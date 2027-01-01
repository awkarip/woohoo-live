/** Membaca file ekspor dari TikTok LIVE Backstage. Nama kolomnya tergantung bahasa, jadi bisa dipilih sendiri. */
import type { Creator } from "./creator";
import type { AccountPayout } from "./payout";
import { parseUsername } from "./roster";
import type { LiveSession, TiktokAccount } from "./types";

/** Hasil satu akun dalam satu bulan. null berarti kolomnya tidak ada di file. */
export interface BackstageResult {
  username: string;
  diamonds: number;
  liveMin: number | null;
  days: number | null;
}

export type Cell = string | number | undefined;
export const BACKSTAGE_FIELDS = ["username", "diamonds", "liveMin", "days"] as const;
export type BackstageField = (typeof BACKSTAGE_FIELDS)[number];
/** Nomor kolom mulai dari 0. null berarti tidak dipakai. */
export type BackstageColumns = Record<BackstageField, number | null>;

export const MAX_BACKSTAGE_ROWS = 2000;
const MAX_DIAMONDS = 1e12;
const MAX_MINUTES = 31 * 24 * 60;
const HEADER_SEARCH = 20;

/** Yang di depan lebih dipercaya. */
const PATTERNS: Record<BackstageField, RegExp[]> = {
  username: [/^(creator'?s? )?(username|user name|nama pengguna)$/, /^(creator|kreator)$/, /username|nama pengguna/],
  diamonds: [/^(total )?(diamonds?|berlian)$/, /^(diamonds?|berlian)\b/],
  liveMin: [/^(total )?(live duration|durasi live|durasi siaran)/, /live duration|durasi live/],
  days: [/^valid go live days/, /valid.*(days|hari)|hari.*valid/, /^(go )?live days|^hari live/],
};
/** Kolom pembanding dan rincian yang namanya mirip. */
const IGNORED = /fan ?club|last month|bulan lalu|\bratio\b|\brasio\b|%|l30d|goal|target/;

const clean = (cell: Cell): string => String(cell ?? "").trim().replace(/\s+/g, " ").toLowerCase();

export function guessColumns(header: Cell[]): BackstageColumns {
  const names = header.map(clean);
  const find = (field: BackstageField): number | null => {
    for (const pattern of PATTERNS[field]) {
      const index = names.findIndex((name) => pattern.test(name) && !IGNORED.test(name));
      if (index >= 0) return index;
    }
    return null;
  };
  return { username: find("username"), diamonds: find("diamonds"), liveMin: find("liveMin"), days: find("days") };
}

/** Kadang ada judul atau rentang tanggal di atas tabelnya. */
export function findHeader(table: Cell[][]): number {
  const index = table.slice(0, HEADER_SEARCH).findIndex((row) => {
    const columns = guessColumns(row);
    return columns.username !== null && columns.diamonds !== null;
  });
  return Math.max(0, index);
}

/** Kosong dan "-" berarti 0. `1.2K` ditolak karena sudah dibulatkan. */
export function parseCount(cell: Cell): number | null {
  if (typeof cell === "number") return Number.isInteger(cell) && cell >= 0 ? cell : null;
  const text = clean(cell).replace(/\s/g, "");
  if (!text || text === "-") return 0;
  if (/^\d+$/.test(text)) return Number(text);
  return /^\d{1,3}([.,])\d{3}(\1\d{3})*$/.test(text) ? Number(text.replace(/[.,]/g, "")) : null;
}

const UNIT_MINUTES: [RegExp, number][] = [
  [/^(d|days?|hari)$/, 1440],
  [/^(h|hrs?|hours?|jam|j)$/, 60],
  [/^(m|mins?|minutes?|menit|mnt)$/, 1],
  [/^(s|secs?|seconds?|detik|dtk)$/, 1 / 60],
];

/** `12h 30m`, `12 jam 30 menit`, dan `12:30:00`. Angka biasa dianggap jam, kecuali judul kolomnya menyebut menit. */
export function parseLiveTime(cell: Cell, header: Cell): number | null {
  const text = clean(cell);
  if (!text || text === "-") return 0;
  const clock = /^(\d+):([0-5]\d)(?::([0-5]\d))?$/.exec(text);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  if (/^\d+([.,]\d+)?$/.test(text)) return Math.round(Number(text.replace(",", ".")) * (/\bmin|menit/.test(clean(header)) ? 1 : 60));
  const parts = [...text.matchAll(/(\d+(?:[.,]\d+)?)\s*([a-z]+)/g)];
  if (parts.length === 0 || text.replace(/(\d+(?:[.,]\d+)?)\s*([a-z]+)/g, "").trim()) return null;
  let total = 0;
  for (const [, amount = "", unit = ""] of parts) {
    const minutes = UNIT_MINUTES.find(([pattern]) => pattern.test(unit))?.[1];
    if (minutes === undefined) return null;
    total += Number(amount.replace(",", ".")) * minutes;
  }
  return Math.floor(total);
}

export const isValidResult = ({ username, diamonds, liveMin, days }: BackstageResult): boolean =>
  parseUsername(username).ok &&
  Number.isInteger(diamonds) && diamonds >= 0 && diamonds <= MAX_DIAMONDS &&
  (liveMin === null || (Number.isInteger(liveMin) && liveMin >= 0 && liveMin <= MAX_MINUTES)) &&
  (days === null || (Number.isInteger(days) && days >= 0 && days <= 31));

export interface BackstageTable {
  results: BackstageResult[];
  /** Baris yang dilewati, dengan nomor baris di filenya. */
  problems: { row: number; message: string }[];
}

export function readBackstage(table: Cell[][], headerIndex: number, columns: BackstageColumns): BackstageTable {
  const header = table[headerIndex] ?? [];
  const results = new Map<string, BackstageResult>();
  const problems: BackstageTable["problems"] = [];
  const { username: nameColumn, diamonds: diamondColumn, liveMin: liveColumn, days: dayColumn } = columns;
  if (nameColumn === null || diamondColumn === null) return { results: [], problems };
  table.slice(headerIndex + 1).forEach((cells, i) => {
    if (cells.every((cell) => !clean(cell))) return;
    const skip = (message: string) => problems.push({ row: headerIndex + i + 2, message });
    const username = parseUsername(String(cells[nameColumn] ?? ""));
    if (!username.ok) return skip(username.error);
    const diamonds = parseCount(cells[diamondColumn]);
    if (diamonds === null) return skip(`Berlian @${username.value} tidak terbaca: ${cells[diamondColumn]}`);
    const liveMin = liveColumn === null ? null : parseLiveTime(cells[liveColumn], header[liveColumn]);
    if (liveColumn !== null && liveMin === null) return skip(`Durasi @${username.value} tidak terbaca: ${cells[liveColumn]}`);
    const days = dayColumn === null ? null : parseCount(cells[dayColumn]);
    if (dayColumn !== null && days === null) return skip(`Hari live @${username.value} tidak terbaca: ${cells[dayColumn]}`);
    const result = { username: username.value, diamonds, liveMin, days };
    if (!isValidResult(result)) return skip(`Angka @${username.value} tidak masuk akal untuk satu bulan.`);
    if (results.has(result.username)) return skip(`@${result.username} ada dua kali. Yang dipakai baris pertama.`);
    results.set(result.username, result);
  });
  return { results: [...results.values()], problems };
}

export interface BackstageGroups {
  accounts: BackstageResult[];
  creators: BackstageResult[];
  unknown: BackstageResult[];
}

/** Akun yang dipegang agensi, host luar, dan yang belum ada di daftar mana pun. Yang mirip tidak digabung otomatis. */
export function groupBackstage(results: BackstageResult[], accounts: TiktokAccount[], creators: Creator[]): BackstageGroups {
  const own = new Set(accounts.map((a) => a.username));
  const active = new Set(accounts.filter((a) => a.status === "AKTIF").map((a) => a.username));
  const outside = new Set(creators.filter((c) => c.status === "AKTIF").map((c) => c.username));
  const sorted = results.toSorted((a, b) => b.diamonds - a.diamonds || a.username.localeCompare(b.username));
  // Akun yang sudah dilepas bisa menjadi host luar.
  const isOwn = ({ username }: BackstageResult) => active.has(username) || (own.has(username) && !outside.has(username));
  return {
    accounts: sorted.filter(isOwn),
    creators: sorted.filter((r) => !isOwn(r) && outside.has(r.username)),
    unknown: sorted.filter((r) => !isOwn(r) && !outside.has(r.username)),
  };
}

export interface BackstageRow {
  username: string;
  /** null kalau akun ini tidak ada di file Backstage. */
  result: BackstageResult | null;
  /** Koin bulan itu di Input Live. */
  coins: number;
  withdrawn: number;
  /** null kalau kurs belum ada. */
  remaining: number | null;
}

/** Hasil Backstage di samping catatan sendiri. Akun yang hanya ada di salah satunya tetap muncul. */
export function buildBackstageRows(results: BackstageResult[], sessions: LiveSession[], payouts: AccountPayout[], accounts: TiktokAccount[]): BackstageRow[] {
  const byName = new Map(results.map((r) => [r.username, r]));
  const payoutOf = new Map(payouts.map((p) => [p.accountId, p]));
  const coins = new Map<string | null, number>();
  for (const a of sessions.flatMap((s) => s.accounts)) coins.set(a.accountId, (coins.get(a.accountId) ?? 0) + a.coins);
  return accounts
    .map((account): BackstageRow => {
      const payout = payoutOf.get(account.id);
      return {
        username: account.username,
        result: byName.get(account.username) ?? null,
        coins: coins.get(account.id) ?? 0,
        withdrawn: payout?.withdrawn ?? 0,
        remaining: payout ? payout.difference && -payout.difference : 0,
      };
    })
    .filter((row) => row.result || row.coins > 0 || row.withdrawn > 0)
    .toSorted((a, b) => (b.result?.diamonds ?? -1) - (a.result?.diamonds ?? -1) || b.coins - a.coins);
}
