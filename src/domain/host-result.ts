/** Hasil tiap host: perkiraan omzet live-nya dikurangi gajinya. */
import { revenueRupiah } from "./finance";
import type { PayrollRow, PayslipAmounts } from "./payroll";
import { buildRecap } from "./recap";
import type { Host, LiveSession } from "./types";

/** Biaya gaji satu host. Potongan kasbon bukan pengurang biaya, karena uangnya sudah keluar lebih dulu. */
export const hostCost = ({ net, advance }: Pick<PayslipAmounts, "net" | "advance">): number => Math.max(0, net + advance);

export interface HostResult {
  hostId: string;
  name: string;
  present: number;
  liveMin: number;
  coins: number;
  /** Perkiraan dari USD. null kalau kurs belum ada. */
  revenue: number | null;
  /** null kalau aturan gaji belum diisi. */
  pay: number | null;
  isPaid: boolean;
  /** Omzet dikurangi gaji. */
  result: number | null;
  /** Gaji dibagi omzet, dalam persen. */
  payShare: number | null;
  perHour: number | null;
}

export const HOST_SORTS = ["name", "present", "liveMin", "coins", "revenue", "perHour", "pay", "payShare", "result"] as const;
export type HostSort = (typeof HOST_SORTS)[number];

export function hostResult(row: Pick<HostResult, "hostId" | "name" | "present" | "liveMin" | "coins" | "revenue" | "pay" | "isPaid">): HostResult {
  const { revenue, pay, liveMin } = row;
  return {
    ...row,
    result: revenue === null || pay === null ? null : revenue - pay,
    payShare: revenue === null || pay === null || revenue === 0 ? null : (pay / revenue) * 100,
    perHour: revenue === null || liveMin === 0 ? null : (revenue * 60) / liveMin,
  };
}

/** `payroll` null kalau aturan gaji belum diisi. */
export function buildHostResults(hosts: Host[], sessions: LiveSession[], payroll: PayrollRow[] | null, rate: number | null): HostResult[] {
  const live = new Map(buildRecap(sessions, "host").map((row) => [row.key, row]));
  const slips = new Map((payroll ?? []).map((row) => [row.host.id, row]));
  const names = new Map(hosts.map((h) => [h.id, h.name]));
  return [...new Set([...live.keys(), ...slips.keys()])].map((hostId) => {
    const own = live.get(hostId);
    const slip = slips.get(hostId);
    return hostResult({
      hostId,
      name: names.get(hostId) ?? "Tidak dikenal",
      present: own?.present ?? 0,
      liveMin: own?.durationMin ?? 0,
      coins: own?.coins ?? 0,
      revenue: rate === null ? null : revenueRupiah(own?.usd ?? 0, rate),
      pay: payroll === null ? null : slip ? hostCost(slip.amounts) : 0,
      isPaid: slip ? slip.paid !== null : false,
    });
  });
}

export function hostTotals(rows: HostResult[]): HostResult {
  const sum = (pick: (row: HostResult) => number) => rows.reduce((total, row) => total + pick(row), 0);
  const known = (pick: (row: HostResult) => number | null) => (rows.some((row) => pick(row) === null) ? null : sum((row) => pick(row) ?? 0));
  return hostResult({ hostId: "", name: "Total", present: sum((r) => r.present), liveMin: sum((r) => r.liveMin), coins: sum((r) => r.coins), revenue: known((r) => r.revenue), pay: known((r) => r.pay), isPaid: rows.length > 0 && rows.every((r) => r.isPaid) });
}

/** Yang angkanya belum bisa dihitung selalu di bawah. */
export function sortHosts(rows: HostResult[], sort: HostSort, direction: "asc" | "desc"): HostResult[] {
  const sign = direction === "asc" ? 1 : -1;
  const byName = (a: HostResult, b: HostResult) => a.name.localeCompare(b.name, "id", { numeric: true });
  return rows.toSorted((a, b) => {
    if (sort === "name") return sign * byName(a, b);
    const [x, y] = [a[sort], b[sort]];
    if (x === null || y === null) return Number(x === null) - Number(y === null) || byName(a, b);
    return sign * (x - y) || byName(a, b);
  });
}
