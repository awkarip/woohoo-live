"use client";

import { useState } from "react";
import { chartScale, smoothPath } from "@/lib/chart-geometry";
import { formatDay, formatNumber, formatRupiahShort } from "@/lib/format";
import { useChartWidth } from "@/lib/use-chart-width";

export interface DayPoint {
  value: number;
  /** Baris di kotak keterangan saat harinya disentuh. */
  lines: string[];
}

interface DayChartProps {
  kind: "bars" | "area";
  unit: "coins" | "rupiah";
  label: string;
  /** Semua tanggal di sumbu, termasuk yang belum ada datanya. */
  dates: string[];
  /** Pengganti tulisan tanggal, misalnya nama bulan. */
  labels?: string[];
  /** Mulai dari tanggal pertama. Boleh lebih pendek dari `dates`. */
  points: DayPoint[];
  /** Garis putus-putus, misalnya rata-rata bulan lalu. Artinya ditulis di judul kartu. */
  reference?: number;
  height?: number;
}

const TOP = 22;
const LEFT = 62;
/** Separuh lebar tulisan tanggal, supaya yang paling kanan tidak terpotong. */
const LABEL_HALF = 20;
const HALO = { paintOrder: "stroke", stroke: "var(--color-card)", strokeWidth: 4 } as const;

export function DayChart({ kind, unit, label, dates, labels, points, reference, height = 240 }: DayChartProps) {
  const [box, width] = useChartWidth();
  const [active, setActive] = useState<number | null>(null);
  const base = height - 24;
  const format = unit === "rupiah" ? formatRupiahShort : formatNumber;
  const values = points.map((p) => p.value);
  const { min, max, ticks } = chartScale([...values, reference ?? 0]);
  const slot = (width - LEFT) / dates.length;
  const x = (i: number) => LEFT + slot * (i + 0.5);
  const y = (value: number) => base - ((value - min) / (max - min)) * (base - TOP);
  const labelEvery = Math.max(1, Math.ceil(48 / slot));
  // Batang diberi angka di puncaknya, garis di ujungnya.
  const marked = kind === "bars" ? values.indexOf(Math.max(...values)) : values.length - 1;
  const markedValue = values[marked] ?? 0;
  const shown = active === null ? undefined : points[active];

  const follow = (event: React.PointerEvent<HTMLDivElement>) => {
    const pointer = event.clientX - event.currentTarget.getBoundingClientRect().left;
    setActive(Math.max(0, Math.min(points.length - 1, Math.floor((pointer - LEFT) / slot))));
  };

  return (
    <div ref={box} className="relative" onPointerMove={follow} onPointerDown={follow} onPointerLeave={() => setActive(null)}>
      <svg viewBox={`0 0 ${width} ${height}`} className="block w-full" style={{ height }} role="img" aria-label={label} fontSize="12">
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={LEFT} x2={width} y1={y(tick)} y2={y(tick)} stroke={tick === 0 && min < 0 ? "var(--color-muted)" : "var(--color-line)"} />
            <text x={LEFT - 8} y={y(tick) + 4} textAnchor="end" fill="var(--color-muted)">
              {format(tick)}
            </text>
          </g>
        ))}
        {dates.map((date, i) =>
          i % labelEvery === 0 ? (
            <text key={date} x={Math.min(width - LABEL_HALF, x(i))} y={height - 4} textAnchor="middle" fill="var(--color-muted)">
              {labels ? labels[i] : slot * labelEvery < 60 && i > 0 ? Number(date.slice(8)) : formatDay(date)}
            </text>
          ) : null,
        )}
        {kind === "bars" ? (
          <Bars values={values} active={active} x={x} y={y} thickness={Math.min(24, Math.max(3, slot - 3))} />
        ) : (
          <Area values={values} active={active} x={x} y={y} base={base} />
        )}
        {reference !== undefined && (
          <line x1={LEFT} x2={width} y1={y(reference)} y2={y(reference)} stroke="var(--color-ink)" strokeWidth="1.5" strokeDasharray="6 4" />
        )}
        {active === null && markedValue !== 0 && (
          <text x={Math.min(width - 32, Math.max(LEFT + 28, x(marked)))} y={y(markedValue) - 10} textAnchor="middle" fontWeight="700" fill="var(--color-ink)" {...HALO}>
            {format(markedValue)}
          </text>
        )}
      </svg>
      {active !== null && shown && (
        <div
          className="pointer-events-none absolute top-0 z-10 max-w-60 rounded-md bg-ink px-2.5 py-1.5 text-xs text-page"
          style={x(active) > width / 2 ? { right: width - x(active) + slot / 2 + 6 } : { left: x(active) + slot / 2 + 6 }}
        >
          <b>{labels?.[active] ?? formatDay(dates[active] ?? "")}</b>
          {shown.lines.map((line) => (
            <div key={line}>{line}</div>
          ))}
        </div>
      )}
    </div>
  );
}

interface MarksProps {
  values: number[];
  active: number | null;
  x: (i: number) => number;
  y: (value: number) => number;
}

function Bars({ values, active, x, y, thickness }: MarksProps & { thickness: number }) {
  return values.map((value, i) => {
    const height = y(0) - y(value);
    const radius = Math.min(4, thickness / 2, height);
    const left = x(i) - thickness / 2;
    const shape = `M${left} ${y(0)}v${radius - height}q0 ${-radius} ${radius} ${-radius}h${thickness - radius * 2}q${radius} 0 ${radius} ${radius}v${height - radius}z`;
    return value > 0 && <path key={i} d={shape} fill="var(--color-series-1)" opacity={active === null || active === i ? 1 : 0.4} />;
  });
}

function Area({ values, active, x, y, base }: MarksProps & { base: number }) {
  const last = values.length - 1;
  const dot = active ?? last;
  const line = smoothPath(values.map((value, i) => [x(i), y(value)] as const));
  return (
    <>
      <path d={`${line}L${x(last)} ${y(0)}L${x(0)} ${y(0)}Z`} fill="var(--color-series-1)" opacity="0.1" />
      <path d={line} fill="none" stroke="var(--color-series-1)" strokeWidth="2" strokeLinejoin="round" />
      {active !== null && <line x1={x(active)} x2={x(active)} y1={TOP} y2={base} stroke="var(--color-muted)" />}
      <circle cx={x(dot)} cy={y(values[dot] ?? 0)} r="5" fill="var(--color-series-1)" stroke="var(--color-card)" strokeWidth="2" />
    </>
  );
}
