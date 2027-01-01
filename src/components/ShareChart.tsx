import Link from "next/link";
import { formatPercent, formatRupiah, formatRupiahShort } from "@/lib/format";

export interface Share {
  key: string;
  name: string;
  amount: number;
  href?: string;
  isActive?: boolean;
}

/** Warna mengikuti urutan. Kunci kosong adalah gabungan sisanya, selalu abu-abu. */
const COLORS = ["var(--color-series-1)", "var(--color-share-2)", "var(--color-share-3)", "var(--color-share-4)"];
const SIZE = 190;
const RADIUS = 76;
const AROUND = 2 * Math.PI * RADIUS;
const GAP = 2;

/** Porsi tiap bagian dari totalnya. Nilainya selalu tertulis di samping, jadi tidak bergantung pada warna. */
export function ShareChart({ label, shares }: { label: string; shares: Share[] }) {
  const total = shares.reduce((sum, share) => sum + share.amount, 0);
  const hasActive = shares.some((share) => share.isActive);
  const slices = shares.map((share, i) => ({
    ...share,
    color: share.key ? COLORS[i] : "var(--color-muted)",
    length: (share.amount / total) * AROUND,
    start: (shares.slice(0, i).reduce((sum, s) => sum + s.amount, 0) / total) * AROUND,
    percent: formatPercent(Math.round((share.amount / total) * 100)),
  }));
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE} role="img" aria-label={label}>
        <g transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`} fill="none" strokeWidth="26">
          {slices.map((slice) => (
            <circle
              key={slice.key || "rest"}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              stroke={slice.color}
              strokeDasharray={`${Math.max(1, slice.length - (slices.length > 1 ? GAP : 0))} ${AROUND}`}
              strokeDashoffset={-slice.start}
              opacity={hasActive && !slice.isActive ? 0.3 : 1}
            >
              <title>{`${slice.name}: ${formatRupiah(slice.amount)} (${slice.percent})`}</title>
            </circle>
          ))}
        </g>
        <text x={SIZE / 2} y={SIZE / 2 - 6} textAnchor="middle" fontSize="12" fill="var(--color-muted)">Total</text>
        <text x={SIZE / 2} y={SIZE / 2 + 14} textAnchor="middle" fontSize="17" fontWeight="700" fill="var(--color-ink)">{formatRupiahShort(total)}</text>
      </svg>
      <ul className="w-full max-w-md min-w-0 sm:flex-1">
        {slices.map((slice) => {
          const content = (
            <>
              <span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ background: slice.color }} />
              <span className="min-w-0 flex-1 truncate font-medium">{slice.name}</span>
              <b className="whitespace-nowrap tabular-nums">{formatRupiah(slice.amount)}</b>
              <span className="w-9 text-right text-xs text-muted tabular-nums">{slice.percent}</span>
            </>
          );
          const style = "flex items-center gap-2.5 rounded-lg px-2 py-1.5";
          return (
            <li key={slice.key || "rest"}>
              {slice.href ? (
                <Link href={slice.href} scroll={false} aria-current={slice.isActive ? "true" : undefined} className={`${style} ${slice.isActive ? "bg-accent-soft" : "hover:bg-page"}`}>{content}</Link>
              ) : (
                <div className={style}>{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
