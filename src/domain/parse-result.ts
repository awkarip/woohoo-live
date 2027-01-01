/** Dipakai semua pemeriksa isian di folder domain. */
export const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

/** Batas nominal rupiah untuk satu isian. */
export const MAX_AMOUNT = 1e12;

export const hasTwoDecimals = (value: number): boolean => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
