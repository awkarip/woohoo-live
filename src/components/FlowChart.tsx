"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { niceStep } from "@/lib/chart-geometry";
import { formatRupiahShort } from "@/lib/format";
import { useChartWidth } from "@/lib/use-chart-width";

export interface FlowPoint {
  key: string;
  /** Tulisan pendek di sumbu. */
  label: string;
  /** Judul kotak keterangan. */
  title: string;
  income: number;
  expense: number;
  lines: string[];
  /** Dibuka saat batangnya diklik. */
  href?: string;
}

const HEIGHT = 250;
const TOP = 14;
const BASE = HEIGHT - 24;
const LEFT = 62;
const TICKS = [0, 1, 2, 3, 4];
const SERIES = [
  { key: "income", name: "Uang masuk", color: "var(--color-series-1)" },
  { key: "expense", name: "Uang keluar", color: "var(--color-series-2)" },
] as const;

/** Uang masuk dan keluar berdampingan di tiap hari, minggu, atau bulan. */
export function FlowChart({ label, points }: { label: string; points: FlowPoint[] }) {
  const router = useRouter();
  const [box, width] = useChartWidth();
  const [active, setActive] = useState<number | null>(null);
  const step = niceStep(Math.max(...points.flatMap((p) => [p.income, p.expense])));
  const slot = (width - LEFT) / points.length;
  const thickness = Math.min(18, Math.max(2, (slot - 4) / 2));
  const center = (i: number) => LEFT + slot * (i + 0.5);
  const y = (value: number) => BASE - (value / (step * 4)) * (BASE - TOP);
  const longest = Math.max(...points.map((p) => p.label.length));
  const labelEvery = Math.max(1, Math.ceil((longest * 7 + 8) / slot));
  const shown = active === null ? undefined : points[active];

  const indexAt = (event: React.PointerEvent | React.MouseEvent) =>
    Math.max(0, Math.min(points.length - 1, Math.floor((event.clientX - event.currentTarget.getBoundingClientRect().left - LEFT) / slot)));
  // Di layar sentuh, ketukan pertama menampilkan rincian dan ketukan kedua membukanya.
  const press = (event: React.PointerEvent) => {
    const index = indexAt(event);
    const href = points[index]?.href;
    if (href && (event.pointerType === "mouse" || index === active)) router.push(href, { scroll: false });
    else setActive(index);
  };

  return (
    <>
      <ul className="mb-2 flex gap-4 text-[13px]">
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-sm" style={{ background: s.color }} />
            {s.name}
          </li>
        ))}
      </ul>
      <div
        ref={box}
        className={`relative ${shown?.href ? "cursor-pointer" : ""}`}
        onPointerMove={(event) => event.pointerType === "mouse" && setActive(indexAt(event))}
        onPointerLeave={(event) => event.pointerType === "mouse" && setActive(null)}
        onPointerUp={press}
      >
        <svg viewBox={`0 0 ${width} ${HEIGHT}`} className="block w-full" style={{ height: HEIGHT }} role="img" aria-label={label} fontSize="12">
          {active !== null && <rect x={center(active) - slot / 2} y={TOP} width={slot} height={BASE - TOP} fill="var(--color-page)" />}
          {TICKS.map((i) => (
            <g key={i}>
              <line x1={LEFT} x2={width} y1={y(i * step)} y2={y(i * step)} stroke="var(--color-line)" />
              <text x={LEFT - 8} y={y(i * step) + 4} textAnchor="end" fill="var(--color-muted)">
                {formatRupiahShort(i * step)}
              </text>
            </g>
          ))}
          {points.map((point, i) => (
            <g key={point.key}>
              {i % labelEvery === 0 && (
                <text x={center(i)} y={HEIGHT - 4} textAnchor="middle" fill="var(--color-muted)">
                  {point.label}
                </text>
              )}
              {SERIES.map((s, side) => (
                <Bar key={s.key} x={center(i) + (side === 0 ? -thickness - 1 : 1)} top={y(point[s.key])} thickness={thickness} color={s.color} />
              ))}
            </g>
          ))}
        </svg>
        {active !== null && shown && (
          <div
            className="pointer-events-none absolute top-0 z-10 max-w-64 rounded-md bg-ink px-2.5 py-1.5 text-xs text-page"
            style={center(active) > width / 2 ? { right: width - center(active) + slot / 2 + 6 } : { left: center(active) + slot / 2 + 6 }}
          >
            <b>{shown.title}</b>
            {shown.lines.map((line) => (
              <div key={line}>{line}</div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function Bar({ x, top, thickness, color }: { x: number; top: number; thickness: number; color: string }) {
  const height = BASE - top;
  if (height <= 0) return null;
  const radius = Math.min(3, thickness / 2, height);
  return <path d={`M${x} ${BASE}v${radius - height}q0 ${-radius} ${radius} ${-radius}h${thickness - radius * 2}q${radius} 0 ${radius} ${radius}v${height - radius}z`} fill={color} />;
}
