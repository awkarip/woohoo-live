import { isDate, isMonth } from "@/domain/calendar";

export type SortDirection = "asc" | "desc";
export type RawParams = Record<string, string | string[] | undefined>;

const read = (params: RawParams, key: string): string => {
  const value = params[key];
  return typeof value === "string" ? value : "";
};

/** Pilihan dari URL. Nilai yang tidak dikenal diganti `fallback`. */
export function readOption<T extends string>(params: RawParams, key: string, options: readonly T[], fallback: T): T {
  return options.find((option) => option === read(params, key)) ?? fallback;
}

/** Kata kunci dari kotak cari. */
export const readSearch = (params: RawParams): string => read(params, "q").trim().slice(0, 80);

export function readMonth(params: RawParams, fallback: string): string {
  const value = read(params, "month");
  return isMonth(value) ? value : fallback;
}

export function readDate(params: RawParams, fallback: string): string {
  const value = read(params, "date");
  return isDate(value) ? value : fallback;
}

/** Nomor halaman, selalu di antara 1 dan `pageCount`. */
export function readPage(params: RawParams, pageCount: number): number {
  const value = Number(read(params, "page"));
  return Number.isInteger(value) && value > 0 ? Math.min(value, Math.max(1, pageCount)) : 1;
}

export function hrefWith(path: string, params: Record<string, string | number>): string {
  const entries = Object.entries(params).map(([key, value]) => [key, String(value)]);
  return `${path}?${new URLSearchParams(entries)}`;
}
