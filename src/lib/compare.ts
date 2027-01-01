import { changePercent } from "@/domain/profit-loss";
import { formatDay, formatPercent } from "./format";

/** Di atas ini persennya susah dibayangkan, jadi ditulis kelipatannya. */
const MULTIPLE_FROM = 400;

/** `Naik 12% dari bulan lalu`. Kosong kalau tidak ada pembandingnya. */
export function describeChange(current: number, previous: number, than = "bulan lalu"): string {
  const change = changePercent(current, previous);
  if (change === null) return "";
  if (Math.abs(change) < 0.05) return `Sama dengan ${than}`;
  if (change >= MULTIPLE_FROM) return `${Math.round(current / previous)}x lipat dari ${than}`;
  return `${change > 0 ? "Naik" : "Turun"} ${formatPercent(Math.abs(change))} dari ${than}`;
}

/** `+12%`, atau `baru` kalau sebelumnya tidak ada. */
export function shortChange(current: number, previous: number): string {
  const change = changePercent(current, previous);
  if (change === null) return "baru";
  if (change >= MULTIPLE_FROM) return `${Math.round(current / previous)}x`;
  const rounded = Math.round(change);
  return rounded === 0 ? "sama" : `${rounded > 0 ? "+" : "-"}${formatPercent(Math.abs(rounded))}`;
}

/** `1-10 Nov`, atau `27 Nov-3 Des` kalau beda bulan. */
export const formatPeriod = ({ from, to }: { from: string; to: string }): string =>
  from === to ? formatDay(from) : `${from.slice(0, 7) === to.slice(0, 7) ? Number(from.slice(8)) : formatDay(from)}-${formatDay(to)}`;
