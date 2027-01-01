export type Point = readonly [x: number, y: number];

const NICE = [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10];

/** Jarak antar garis sumbu yang enak dibaca. Sumbu selalu punya 4 jarak. */
export function niceStep(max: number): number {
  const raw = Math.max(max, 1) / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  return (NICE.find((k) => k * power >= raw) ?? 10) * power;
}

/** Sumbu yang selalu memuat nol, dan turun ke bawah nol kalau ada nilai minus. */
export function chartScale(values: number[]): { min: number; max: number; ticks: number[] } {
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const step = niceStep(high - low);
  const min = Math.floor(low / step) * step;
  const max = low < 0 ? Math.ceil(high / step) * step : step * 4;
  const count = Math.round((max - min) / step);
  return { min, max, ticks: Array.from({ length: count + 1 }, (_, i) => min + i * step) };
}

/** Garis halus yang tidak pernah melewati nilai aslinya (monotone cubic). */
export function smoothPath(points: Point[]): string {
  const [first] = points;
  if (!first) return "";
  const slopes = points.slice(1).map((p, i) => {
    const before = points[i] ?? p;
    return (p[1] - before[1]) / (p[0] - before[0]);
  });
  const tangents = points.map((_, i) => {
    const left = slopes[i - 1];
    const right = slopes[i];
    if (left === undefined) return right ?? 0;
    if (right === undefined) return left;
    return left * right <= 0 ? 0 : (2 * left * right) / (left + right);
  });
  const curves = points.slice(1).map((p, i) => {
    const before = points[i] ?? p;
    const third = (p[0] - before[0]) / 3;
    const control1 = before[1] + (tangents[i] ?? 0) * third;
    const control2 = p[1] - (tangents[i + 1] ?? 0) * third;
    return `C${before[0] + third} ${control1} ${p[0] - third} ${control2} ${p[0]} ${p[1]}`;
  });
  return `M${first[0]} ${first[1]}${curves.join("")}`;
}
