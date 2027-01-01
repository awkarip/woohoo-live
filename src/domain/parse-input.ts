import { DAY } from "./calendar";

/** Membaca angka dan jam yang diketik pengguna dalam format Indonesia. */

export type Parsed = { ok: true; value: number | null } | { ok: false };

const EMPTY: Parsed = { ok: true, value: null };
const INVALID: Parsed = { ok: false };
const GROUPED = /^\d{1,3}(\.\d{3})+$/;

/** Bilangan bulat: `3420` atau `3.420`. Dipakai untuk koin dan nominal rupiah. */
export function parseWhole(text: string): Parsed {
  const s = text.trim();
  if (!s) return EMPTY;
  if (/^\d+$/.test(s)) return { ok: true, value: Number(s) };
  if (GROUPED.test(s)) return { ok: true, value: Number(s.replaceAll(".", "")) };
  return INVALID;
}

const SHORT_MONEY = /^(\d+(?:[.,]\d{1,2})?)\s*(rb|ribu|k|jt|juta)$/i;

/** Nominal rupiah: `250.000`, `250rb`, atau `1,5jt`. `1.500rb` ditolak karena bisa berarti dua hal. */
export function parseMoney(text: string): Parsed {
  const short = SHORT_MONEY.exec(text.trim());
  if (!short) return parseWhole(text);
  const unit = /^j/i.test(short[2] ?? "") ? 1_000_000 : 1_000;
  return { ok: true, value: Math.round(Number(short[1]?.replace(",", ".")) * unit) };
}

/**
 * Bilangan desimal: `13,67`, `1.234,5`, atau `13.67`. Dipakai untuk USD.
 * `1.500` ditolak karena bisa berarti seribu lima ratus atau satu setengah.
 */
export function parseDecimal(text: string): Parsed {
  const s = text.trim();
  if (!s) return EMPTY;
  const comma = /^(\d+|\d{1,3}(?:\.\d{3})+),(\d+)$/.exec(s);
  if (comma) return { ok: true, value: Number(`${comma[1]?.replaceAll(".", "")}.${comma[2]}`) };
  if (GROUPED.test(s)) return INVALID;
  if (/^\d+(\.\d+)?$/.test(s)) return { ok: true, value: Number(s) };
  return INVALID;
}

/** Durasi: `8:05`, `8.05`, `805`, atau `8`. Hasilnya menit, paling lama 24 jam. */
export function parseDuration(text: string): Parsed {
  const s = text.trim();
  if (!s) return EMPTY;
  const match = /^(\d{1,2})[:.,](\d{2})$/.exec(s) ?? /^(\d{1,2})(\d{2})$/.exec(s) ?? /^(\d{1,2})$/.exec(s);
  if (!match) return INVALID;
  const minutes = Number(match[2] ?? 0);
  const total = Number(match[1]) * 60 + minutes;
  return minutes > 59 || total > DAY ? INVALID : { ok: true, value: total };
}

/** Jam dalam sehari. `24:00` dibaca sebagai 0:00. */
export function parseClock(text: string): Parsed {
  const parsed = parseDuration(text);
  return parsed.ok && parsed.value !== null ? { ok: true, value: parsed.value % DAY } : parsed;
}