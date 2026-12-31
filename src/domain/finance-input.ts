/** Aturan isian kas, kurs, dan saldo awal. */
import { isDate, isMonth } from "./calendar";
import { cashValue } from "./finance";
import { parseDecimal, parseWhole } from "./parse-input";
import type { CashTransaction } from "./types";

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string };

export type CashInput = Pick<CashTransaction, "date" | "categoryId" | "description" | "qty" | "amount">;

const MAX_AMOUNT = 1e12;
const MAX_QTY = 1e6;
const MAX_TEXT = 300;
/** Di luar rentang ini hampir pasti salah ketik, misalnya 17,9 atau 179000. */
const RATE_RANGE = { min: 1_000, max: 100_000 };

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
const hasTwoDecimals = (value: number) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;

export function parseCash(form: Record<"date" | "categoryId" | "description" | "qty" | "amount", string>): Checked<CashInput> {
  const description = form.description.trim();
  if (!isDate(form.date)) return fail("Pilih tanggal.");
  if (!form.categoryId) return fail("Pilih kategori.");
  if (!description) return fail("Isi keterangan.");
  if (description.length > MAX_TEXT) return fail(`Keterangan paling panjang ${MAX_TEXT} huruf.`);

  const qty = parseDecimal(form.qty);
  if (!qty.ok) return fail("Qty harus angka, contoh 2 atau 1,5.");
  const quantity = qty.value ?? 1;
  if (quantity <= 0 || quantity > MAX_QTY || !hasTwoDecimals(quantity)) return fail("Qty tidak valid.");

  const amount = parseWhole(form.amount);
  if (!amount.ok) return fail("Nominal harus angka tanpa koma, contoh 250.000.");
  if (!amount.value) return fail("Nominal harus lebih dari 0.");
  if (amount.value > MAX_AMOUNT) return fail("Nominal terlalu besar.");
  return { ok: true, value: { date: form.date, categoryId: form.categoryId, description, qty: quantity, amount: amount.value } };
}

/** Transaksi lain dengan tanggal, kategori, dan jumlah yang sama. Mungkin tercatat dua kali. */
export const findSameCash = (input: CashInput, ownId: string | null, existing: CashTransaction[]): CashTransaction | undefined =>
  existing.find(
    (t) =>
      t.id !== ownId &&
      t.date === input.date &&
      t.categoryId === input.categoryId &&
      cashValue(t) === input.qty * input.amount,
  );

/** `17.900` dibaca tujuh belas ribu sembilan ratus, karena kurs tidak mungkin 17,9. */
export function parseRate(text: string): Checked<number> {
  const whole = parseWhole(text);
  const parsed = whole.ok ? whole : parseDecimal(text);
  if (!parsed.ok) return fail("Kurs harus angka, contoh 17.900.");
  if (parsed.value === null) return fail("Isi kurs.");
  if (parsed.value < RATE_RANGE.min || parsed.value > RATE_RANGE.max || !hasTwoDecimals(parsed.value)) {
    return fail("Kurs harus antara 1.000 dan 100.000 rupiah per USD.");
  }
  return { ok: true, value: parsed.value };
}

/** Saldo boleh minus, ditulis dengan tanda minus di depan. */
export function parseBalance(text: string): Checked<number> {
  const trimmed = text.trim();
  const isNegative = /^[-\u2212]/.test(trimmed);
  const parsed = parseWhole(isNegative ? trimmed.slice(1) : trimmed);
  if (!parsed.ok) return fail("Saldo harus angka tanpa koma, contoh 5.000.000.");
  if (parsed.value === null) return fail("Isi saldo awal. Tulis 0 kalau memang kosong.");
  if (parsed.value > MAX_AMOUNT) return fail("Saldo terlalu besar.");
  return { ok: true, value: isNegative && parsed.value > 0 ? -parsed.value : parsed.value };
}

export const parseMonth = (text: string): Checked<string> => (isMonth(text) ? { ok: true, value: text } : fail("Pilih bulan."));
