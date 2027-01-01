/** Aturan isian kas, kurs, dan saldo awal. */
import { isDate, isMonth } from "./calendar";
import { cashValue } from "./finance";
import { parseDecimal, parseMoney, parseWhole } from "./parse-input";
import { fail, hasTwoDecimals, MAX_AMOUNT } from "./parse-result";
import type { PayslipInput } from "./payroll";
import { DEBT_KINDS, PAYOUT_KINDS, WALLET_TYPES, type CashCategory, type CashTransaction, type Debt, type Wallet, type WalletTransfer } from "./types";

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string };

export type CashInput = Omit<CashTransaction, "id" | "code" | "type" | "debtId" | "investorId" | "items" | "hasReceipt" | "fromSlip">;
export type DebtInput = Omit<Debt, "id" | "code" | "movements">;
/** Tipe hanya dipakai untuk kategori baru. Setelah itu tidak berubah. */
export type CategoryInput = Omit<CashCategory, "id">;
export type WalletInput = Omit<Wallet, "id" | "isDefault">;
export type TransferInput = Omit<WalletTransfer, "id" | "code">;

const MAX_QTY = 1e6;
const MAX_USD = 1e7;
const MAX_TEXT = 300;
const MAX_NAME = 60;
const MAX_DETAIL = 100;
/** Di luar rentang ini hampir pasti salah ketik, misalnya 16,5 atau 165000. */
const RATE_RANGE = { min: 1_000, max: 100_000 };

function parseAmount(text: string): Checked<number> {
  const amount = parseMoney(text);
  if (!amount.ok) return fail("Nominal harus angka, contoh 250.000, 250rb, atau 1,5jt.");
  if (!amount.value) return fail("Nominal harus lebih dari 0.");
  if (amount.value > MAX_AMOUNT) return fail("Nominal terlalu besar.");
  return { ok: true, value: amount.value };
}

type PayoutKey = "payoutMonth" | "payoutUsd" | "payoutKind" | "payoutGross" | "payoutAccountId";
type PayoutInput = Pick<CashInput, PayoutKey>;
const NO_PAYOUT: PayoutInput = { payoutMonth: null, payoutUsd: null, payoutKind: null, payoutGross: null, payoutAccountId: null };
/** Isian form untuk kas yang bukan uang TikTok. */
export const EMPTY_PAYOUT: Record<PayoutKey, string> = { payoutMonth: "", payoutUsd: "", payoutKind: "", payoutGross: "", payoutAccountId: "" };

/** Jenis yang dikosongkan berarti bukan uang TikTok, jadi isian lainnya ikut dihapus. */
function parsePayout(form: Record<PayoutKey, string>, received: number): Checked<PayoutInput> {
  if (!form.payoutKind) return { ok: true, value: NO_PAYOUT };
  const payoutKind = PAYOUT_KINDS.find((kind) => kind === form.payoutKind);
  if (!payoutKind) return fail("Pilih jenis uang masuk.");
  if (!isMonth(form.payoutMonth)) return fail("Pilih bulan live.");
  const usd = parseDecimal(form.payoutUsd);
  if (!usd.ok || (usd.value !== null && (usd.value <= 0 || usd.value > MAX_USD || !hasTwoDecimals(usd.value)))) {
    return fail("USD cair harus angka lebih dari 0, contoh 1234,56.");
  }
  const gross = form.payoutGross.trim() ? parseAmount(form.payoutGross) : null;
  if (gross && !gross.ok) return gross;
  if (gross && gross.value < received) return fail("Angka sebelum potongan tidak boleh lebih kecil dari uang yang diterima.");
  return {
    ok: true,
    value: {
      payoutKind,
      payoutMonth: form.payoutMonth,
      payoutUsd: usd.value,
      payoutGross: gross?.value ?? null,
      payoutAccountId: payoutKind === "commission" ? null : form.payoutAccountId || null,
    },
  };
}

export function parseCash(form: Record<keyof CashInput, string>): Checked<CashInput> {
  const description = form.description.trim();
  if (!isDate(form.date)) return fail("Pilih tanggal.");
  if (!form.categoryId) return fail("Pilih kategori.");
  if (!form.walletId) return fail("Pilih rekening.");
  if (!description) return fail("Isi keterangan.");
  if (description.length > MAX_TEXT) return fail(`Keterangan paling panjang ${MAX_TEXT} huruf.`);

  const qty = parseDecimal(form.qty);
  if (!qty.ok) return fail("Qty harus angka, contoh 2 atau 1,5.");
  const quantity = qty.value ?? 1;
  if (quantity <= 0 || quantity > MAX_QTY || !hasTwoDecimals(quantity)) return fail("Qty tidak valid.");

  const amount = parseAmount(form.amount);
  if (!amount.ok) return amount;
  const payee = form.payee.trim();
  const reference = form.reference.trim();
  if (payee.length > MAX_DETAIL) return fail(`Penerima paling panjang ${MAX_DETAIL} huruf.`);
  if (reference.length > MAX_DETAIL) return fail(`Nomor bukti paling panjang ${MAX_DETAIL} huruf.`);
  const note = form.note.trim();
  if (note.length > MAX_TEXT) return fail(`Catatan paling panjang ${MAX_TEXT} huruf.`);
  const payout = parsePayout(form, quantity * amount.value);
  if (!payout.ok) return payout;
  const { date, categoryId, walletId } = form;
  return {
    ok: true,
    value: { date, categoryId, walletId, description, qty: quantity, amount: amount.value, payee, reference, note, ...payout.value },
  };
}

export function parseTransfer(form: Record<keyof TransferInput, string>): Checked<TransferInput> {
  if (!isDate(form.date)) return fail("Pilih tanggal.");
  if (!form.fromId) return fail("Pilih rekening asal.");
  if (!form.toId) return fail("Pilih rekening tujuan.");
  if (form.fromId === form.toId) return fail("Rekening asal dan tujuan harus berbeda.");
  const amount = parseAmount(form.amount);
  if (!amount.ok) return amount;
  const note = form.note.trim();
  if (note.length > MAX_TEXT) return fail(`Catatan paling panjang ${MAX_TEXT} huruf.`);
  return { ok: true, value: { date: form.date, fromId: form.fromId, toId: form.toId, amount: amount.value, note } };
}

export function parseWallet(form: Record<keyof WalletInput, string>): Checked<WalletInput> {
  const name = form.name.trim();
  const type = WALLET_TYPES.find((t) => t === form.type);
  if (!name) return fail("Isi nama rekening.");
  if (name.length > MAX_NAME) return fail(`Nama paling panjang ${MAX_NAME} huruf.`);
  if (!type) return fail("Pilih jenis rekening.");
  return { ok: true, value: { name, type, status: form.status === "NONAKTIF" ? "NONAKTIF" : "AKTIF" } };
}

export function parseCategory(form: Record<keyof CategoryInput, string>): Checked<CategoryInput> {
  const name = form.name.trim();
  const groupName = form.groupName.trim();
  if (!name) return fail("Isi nama kategori.");
  if (name.length > MAX_NAME) return fail(`Nama paling panjang ${MAX_NAME} huruf.`);
  if (groupName.length > MAX_NAME) return fail(`Kelompok paling panjang ${MAX_NAME} huruf.`);
  if (form.type !== "income" && form.type !== "expense") return fail("Pilih tipe kategori.");
  // Isian yang rusak tidak boleh diam-diam membuka gaji ke manager.
  if (form.isSensitive !== "yes" && form.isSensitive !== "no") return fail("Pilih siapa yang boleh melihat.");
  if (form.inProfitLoss !== "yes" && form.inProfitLoss !== "no") return fail("Pilih masuk laba rugi atau tidak.");
  return {
    ok: true,
    value: { name, groupName, type: form.type, isSensitive: form.isSensitive === "yes", inProfitLoss: form.inProfitLoss === "yes" },
  };
}

/** Transaksi lain dengan tanggal, kategori, dan jumlah yang sama. Mungkin tercatat dua kali, kecuali ditarik dari akun berbeda. */
export const findSameCash = (input: CashInput, ownId: string | null, existing: CashTransaction[]): CashTransaction | undefined =>
  existing.find(
    (t) =>
      t.id !== ownId &&
      t.date === input.date &&
      t.categoryId === input.categoryId &&
      !(t.payoutAccountId && input.payoutAccountId && t.payoutAccountId !== input.payoutAccountId) &&
      cashValue(t) === input.qty * input.amount,
  );

/** `16.500` dibaca enam belas ribu lima ratus, karena kurs tidak mungkin 16,5. */
export function parseRate(text: string): Checked<number> {
  const whole = parseWhole(text);
  const parsed = whole.ok ? whole : parseDecimal(text);
  if (!parsed.ok) return fail("Kurs harus angka, contoh 16.500.");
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

export function parseDebt(form: Record<keyof DebtInput, string>): Checked<DebtInput> {
  const kind = DEBT_KINDS.find((k) => k === form.kind);
  const party = form.party.trim();
  const note = form.note.trim();
  if (!kind) return fail("Pilih jenis tagihan.");
  const hostId = (kind === "advance" && form.hostId) || null;
  const staffId = (kind === "advance" && !hostId && form.staffId) || null;
  if (!hostId && !staffId && !party) return fail(kind === "advance" ? "Pilih orangnya, atau isi nama." : "Isi nama.");
  if ((hostId || staffId) && party) return fail("Pilih orangnya atau isi nama, jangan dua-duanya.");
  if (party.length > MAX_DETAIL) return fail(`Nama paling panjang ${MAX_DETAIL} huruf.`);
  if (note.length > MAX_TEXT) return fail(`Catatan paling panjang ${MAX_TEXT} huruf.`);
  if (!isDate(form.date)) return fail("Pilih tanggal.");
  if (form.dueDate && !isDate(form.dueDate)) return fail("Jatuh tempo tidak valid.");
  if (form.dueDate && form.dueDate < form.date) return fail("Jatuh tempo tidak boleh sebelum tanggalnya.");
  const amount = parseAmount(form.amount);
  if (!amount.ok) return amount;
  const status = form.status === "BATAL" ? "BATAL" : "AKTIF";
  return { ok: true, value: { kind, hostId, staffId, party, date: form.date, dueDate: form.dueDate || null, amount: amount.value, note, status } };
}

/** Kosong berarti 0. Gaji pokok khusus yang kosong berarti memakai skema koin. */
export function parsePayslip(form: Record<keyof PayslipInput, string>): Checked<PayslipInput> {
  const values = { baseOverride: 0, saweria: 0, extraBonus: 0, tax: 0, advance: 0 };
  for (const key of ["baseOverride", "saweria", "extraBonus", "tax", "advance"] as const) {
    const parsed = parseWhole(form[key]);
    if (!parsed.ok) return fail("Nominal harus angka tanpa koma, contoh 250.000.");
    if ((parsed.value ?? 0) > MAX_AMOUNT) return fail("Nominal terlalu besar.");
    values[key] = parsed.value ?? 0;
  }
  const note = form.note.trim();
  if (note.length > MAX_TEXT) return fail(`Catatan paling panjang ${MAX_TEXT} huruf.`);
  return { ok: true, value: { ...values, baseOverride: form.baseOverride.trim() ? values.baseOverride : null, note } };
}
