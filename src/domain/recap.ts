import type { LiveSession } from "./types";
import { latenessMinutes, totalCoins, totalDuration, totalUsd } from "./session";

export type RecapView = "host" | "account" | "day";

export interface RecapTotals {
  /** Jumlah sesi hadir. Di rekap akun: berapa kali akun dipakai. */
  present: number;
  sick: number;
  leave: number;
  /** Libur tidak dihitung sebagai tidak masuk. */
  off: number;
  /** Tanpa keterangan. */
  absent: number;
  lateMin: number;
  durationMin: number;
  coins: number;
  usd: number;
  /** Total koin bulan sebelumnya, diisi `addPreviousCoins`. */
  previousCoins: number;
}

export interface RecapRow extends RecapTotals {
  /** ID host, ID akun, atau tanggal. Kosong berarti sesi tanpa akun. */
  key: string;
}

export type RecapSortKey = "key" | "coinsPerHour" | keyof RecapTotals;

const ZERO: RecapTotals = { present: 0, sick: 0, leave: 0, off: 0, absent: 0, lateMin: 0, durationMin: 0, coins: 0, usd: 0, previousCoins: 0 };

function add(target: RecapTotals, value: RecapTotals): void {
  target.present += value.present;
  target.sick += value.sick;
  target.leave += value.leave;
  target.off += value.off;
  target.absent += value.absent;
  target.lateMin += value.lateMin;
  target.durationMin += value.durationMin;
  target.coins += value.coins;
  target.usd += value.usd;
  target.previousCoins += value.previousCoins;
}

export function buildRecap(sessions: LiveSession[], view: RecapView): RecapRow[] {
  const rows = new Map<string, RecapRow>();
  const put = (key: string, value: RecapTotals) => {
    const row = rows.get(key) ?? { key, ...ZERO };
    add(row, value);
    rows.set(key, row);
  };

  for (const session of sessions) {
    if (view === "account") {
      // Yang tidak hadir hanya dihitung kalau punya koin, supaya total koin tetap cocok.
      if (session.status !== "HADIR" && !totalCoins(session)) continue;
      for (const a of session.accounts) {
        if (a.slot === 2 && !a.accountId && !a.coins) continue;
        put(a.accountId ?? "", {
          ...ZERO,
          present: 1,
          durationMin: a.durationMin ?? 0,
          coins: a.coins,
          usd: a.usd,
        });
      }
      continue;
    }
    put(view === "host" ? session.hostId : session.date, {
      ...ZERO,
      present: session.status === "HADIR" ? 1 : 0,
      sick: session.status === "SAKIT" ? 1 : 0,
      leave: session.status === "IZIN" ? 1 : 0,
      off: session.status === "LIBUR" ? 1 : 0,
      absent: session.status === "TANPA KETERANGAN" ? 1 : 0,
      lateMin: latenessMinutes(session),
      durationMin: totalDuration(session),
      coins: totalCoins(session),
      usd: totalUsd(session),
    });
  }
  return [...rows.values()];
}

/** Yang hanya live di bulan sebelumnya ikut tampil dengan koin 0, supaya totalnya cocok. */
export function addPreviousCoins(rows: RecapRow[], previous: RecapRow[]): RecapRow[] {
  const before = new Map(previous.map((row) => [row.key, row.coins]));
  const current = new Set(rows.map((row) => row.key));
  const onlyBefore = previous.filter((row) => row.coins > 0 && !current.has(row.key)).map((row) => ({ ...ZERO, key: row.key }));
  return [...rows, ...onlyBefore].map((row) => ({ ...row, previousCoins: before.get(row.key) ?? 0 }));
}

export function recapTotals(rows: RecapTotals[]): RecapTotals {
  const total = { ...ZERO };
  for (const row of rows) add(total, row);
  return total;
}

/** Koin per jam live, atau null kalau tidak ada durasi. */
export const coinsPerHour = (row: Pick<RecapTotals, "coins" | "durationMin">): number | null =>
  row.durationMin ? (row.coins / row.durationMin) * 60 : null;

/** Mengurutkan salinan. Baris tanpa koin per jam selalu di bawah. */
export function sortRecap(
  rows: RecapRow[],
  sortKey: RecapSortKey,
  direction: "asc" | "desc",
  label: (key: string) => string,
): RecapRow[] {
  const sign = direction === "asc" ? 1 : -1;
  const byLabel = (a: RecapRow, b: RecapRow) => label(a.key).localeCompare(label(b.key), "id", { numeric: true });
  return [...rows].sort((a, b) => {
    if (sortKey === "key") return sign * byLabel(a, b);
    const x = sortKey === "coinsPerHour" ? coinsPerHour(a) : a[sortKey];
    const y = sortKey === "coinsPerHour" ? coinsPerHour(b) : b[sortKey];
    if (x === null || y === null) return Number(x === null) - Number(y === null) || byLabel(a, b);
    return sign * (x - y) || byLabel(a, b);
  });
}