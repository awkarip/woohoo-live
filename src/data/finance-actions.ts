"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { monthOf } from "@/domain/calendar";
import { canSeeFinance } from "@/domain/finance";
import { findSameCash, parseBalance, parseCash, parseMonth, parseRate } from "@/domain/finance-input";
import type { FormState } from "@/domain/form-state";
import { formatDate, formatRupiah } from "@/lib/format";
import { currentSource } from "./current-source";
import type { SaveResult } from "./source";
import { getViewer } from "./viewer";

const text = z.string().max(400);
const cashForm = z.object({
  id: text,
  date: text,
  categoryId: text,
  description: text,
  qty: text,
  amount: text,
  confirmed: text,
});
const monthForm = z.object({ month: text, amount: text });

const failure = (message: string): FormState => ({ status: "error", message });
const INVALID = failure("Isian tidak valid. Muat ulang halaman.");
const OWNER_ONLY = failure("Hanya owner yang bisa mengubah ini.");

/** Angka uang dipakai di Beranda, Rekap, dan Kas. */
function finish(result: SaveResult, message: string): FormState {
  if (!result.ok) return failure(result.error);
  revalidatePath("/", "layout");
  return { status: "saved", message };
}

export async function saveCash(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  const fields = cashForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const cash = parseCash(fields.data);
  if (!cash.ok) return failure(cash.error);

  const id = fields.data.id || null;
  const input = cash.value;
  const same = findSameCash(input, id, await currentSource().listCashByMonth(viewer, monthOf(input.date)));
  // Persetujuan hanya berlaku untuk tanggal, kategori, dan jumlah ini.
  const approval = `${input.date}|${input.categoryId}|${input.qty * input.amount}`;
  if (same && fields.data.confirmed !== approval) {
    const total = formatRupiah(input.qty * input.amount);
    const message = `${same.code} "${same.description}" punya tanggal, kategori, dan jumlah yang sama (${total}). Kalau memang dua transaksi berbeda, tekan Tetap simpan.`;
    return { status: "confirm", message, confirmed: approval };
  }
  return finish(await currentSource().saveCash(viewer, id, input), `Tersimpan untuk ${formatDate(input.date)}.`);
}

export async function saveRate(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = monthForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const month = parseMonth(fields.data.month);
  if (!month.ok) return failure(month.error);
  const rate = parseRate(fields.data.amount);
  if (!rate.ok) return failure(rate.error);
  return finish(await currentSource().saveRate(viewer, { month: month.value, rate: rate.value }), "Kurs tersimpan.");
}

export async function saveFirstBalance(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = monthForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const month = parseMonth(fields.data.month);
  if (!month.ok) return failure(month.error);
  const amount = parseBalance(fields.data.amount);
  if (!amount.ok) return failure(amount.error);
  const input = { month: month.value, amount: amount.value };
  return finish(await currentSource().saveFirstBalance(viewer, input), "Saldo awal tersimpan.");
}
