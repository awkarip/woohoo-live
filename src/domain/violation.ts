/** Laporan live yang kena pelanggaran. Sumbernya kolom Pelanggaran di Input Live. */
import { normalUsd } from "./session";
import type { LiveSession } from "./types";

export interface ViolationRow {
  /** Satu baris per akun yang kena, karena satu sesi bisa memakai dua akun. */
  key: string;
  date: string;
  hostId: string;
  accountId: string | null;
  violation: string;
  /** `39%+39,50%` berarti dua kali dalam satu live. */
  times: number;
  coins: number;
  usd: number;
  /** Selisih dari USD normal. Perkiraan, karena dihitung dari koin. */
  lostUsd: number;
}

export interface ViolationTotals {
  lives: number;
  times: number;
  lostUsd: number;
}

export interface ViolationGroup extends ViolationTotals {
  /** ID host atau ID akun. Kosong berarti tanpa akun. */
  key: string;
}

/** Dihitung dalam sen, supaya jumlahnya tidak punya sisa desimal. */
const toCents = (usd: number) => Math.round(usd * 100);

/** Yang terbaru di atas. */
export function listViolations(sessions: LiveSession[]): ViolationRow[] {
  return sessions
    .flatMap((session) =>
      session.accounts.flatMap(({ slot, accountId, violation, coins, usd }): ViolationRow[] => {
        const times = violation.split("+").filter((part) => part.trim()).length;
        if (times === 0) return [];
        const lostUsd = Math.max(0, toCents(normalUsd(coins)) - toCents(usd)) / 100;
        return [{ key: `${session.id}-${slot}`, date: session.date, hostId: session.hostId, accountId, violation: violation.trim(), times, coins, usd, lostUsd }];
      }),
    )
    .toSorted((a, b) => b.date.localeCompare(a.date) || a.key.localeCompare(b.key));
}

export function violationTotals(rows: ViolationRow[]): ViolationTotals {
  const sum = (pick: (row: ViolationRow) => number) => rows.reduce((total, row) => total + pick(row), 0);
  return { lives: rows.length, times: sum((r) => r.times), lostUsd: sum((r) => toCents(r.lostUsd)) / 100 };
}

/** Yang paling sering kena di atas. */
export function groupViolations(rows: ViolationRow[], by: "host" | "account"): ViolationGroup[] {
  const groups = Map.groupBy(rows, (row) => (by === "host" ? row.hostId : (row.accountId ?? "")));
  return [...groups]
    .map(([key, own]) => ({ key, ...violationTotals(own) }))
    .toSorted((a, b) => b.times - a.times || b.lostUsd - a.lostUsd || a.key.localeCompare(b.key));
}
