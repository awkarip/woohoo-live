"use client";

import { useEffect, useRef, useState } from "react";
import { formatDay, formatNumber, formatRupiah } from "@/lib/format";
import { niceStep, smoothPath } from "../_lib/chart-geometry";

export interface Series {
  name: string;
  color: string;
  values: number[];
}

type Unit = "coins" | "rupiah";

interface TrendChartProps {
  dates: string[];
  series: Series[];
  unit: Unit;
}

const HEIGHT = 270;
const TOP = 10;
const BASE = HEIGHT - 26;

const fullLabel = (value: number, unit: Unit) =>
  unit === "rupiah" ? formatRupiah(value) : `${formatNumber(value)} koin`;

function axisLabel(value: number, unit: Unit, step: number): string {
  if (unit === "coins") return formatNumber(value);
  return step >= 1e5 ? `Rp${(value / 1e6).toLocaleString("id-ID")} jt` : formatRupiah(value);
}

export function TrendChart({ dates, series, unit }: TrendChartProps) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(280, entry.contentRect.width));
    });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const left = unit === "rupiah" ? 66 : 58;
  const step = niceStep(Math.max(...series.flatMap((s) => s.values)));
  const labelEvery = Math.max(1, Math.ceil(dates.length / ((width - left) / 52)));
  const x = (i: number) =>
    dates.length < 2 ? (width + left) / 2 : left + 8 + (i * (width - left - 26)) / (dates.length - 1);
  const y = (value: number) => BASE - (value / (step * 4)) * (BASE - TOP);

  const followPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    const pointer = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const distances = dates.map((_, i) => Math.abs(x(i) - pointer));
    setActive(distances.indexOf(Math.min(...distances)));
  };

  return (
    <>
      {series.length > 1 && <Legend series={series} />}
      <div ref={box} className="relative" onPointerMove={followPointer} onPointerLeave={() => setActive(null)}>
        <svg
          viewBox={`0 0 ${width} ${HEIGHT}`}
          className="block h-[270px] w-full"
          role="img"
          aria-label={`${series.map((s) => s.name).join(" dan ")} per hari`}
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <line x1={left} x2={width} y1={y(i * step)} y2={y(i * step)} stroke="var(--color-line)" />
              <text x={left - 8} y={y(i * step) + 4} textAnchor="end" fontSize="12" fill="var(--color-muted)">
                {axisLabel(i * step, unit, step)}
              </text>
            </g>
          ))}
          {dates.map((date, i) =>
            i % labelEvery === 0 ? (
              <text key={date} x={x(i)} y={HEIGHT - 4} textAnchor="middle" fontSize="12" fill="var(--color-muted)">
                {formatDay(date)}
              </text>
            ) : null,
          )}
          {active !== null && <line x1={x(active)} x2={x(active)} y1={TOP} y2={BASE} stroke="var(--color-muted)" />}
          {series.map((s) => (
            <g key={s.name}>
              <path
                d={smoothPath(s.values.map((value, i) => [x(i), y(value)] as const))}
                fill="none"
                stroke={s.color}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {s.values.map((value, i) =>
                i === active || dates.length === 1 ? (
                  <circle key={i} cx={x(i)} cy={y(value)} r="5" fill={s.color} stroke="var(--color-card)" strokeWidth="2" />
                ) : null,
              )}
            </g>
          ))}
        </svg>
        {active !== null && (
          <div
            className="pointer-events-none absolute top-0 rounded-md bg-ink px-2.5 py-1.5 text-xs whitespace-nowrap text-white"
            style={x(active) > width / 2 ? { right: width - x(active) + 10 } : { left: x(active) + 10 }}
          >
            <b>{formatDay(dates[active] ?? "")}</b>
            {series.map((s) => (
              <div key={s.name}>
                {s.name}: {fullLabel(s.values[active] ?? 0, unit)}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function Legend({ series }: { series: Series[] }) {
  return (
    <ul className="mb-2 flex gap-4 text-[13px]">
      {series.map((s) => (
        <li key={s.name} className="flex items-center gap-1.5">
          <span aria-hidden className="h-0.5 w-4" style={{ background: s.color }} />
          {s.name}
        </li>
      ))}
    </ul>
  );
}
