"use server";

import { z } from "zod";
import { isMonth, monthOf } from "@/domain/calendar";
import { MAX_ITEMS, parseItems } from "@/domain/cash-items";
import { canSeeFinance, cashValue } from "@/domain/finance";
import {
  findSameCash,
  parseBalance,
  parseCash,
  parseCategory,
  parseMonth,
  parseRate,
  parseTransfer,
  parseWallet,
} from "@/domain/finance-input";
import type { FormState } from "@/domain/form-state";
import { MAX_WITHDRAWALS, parseWithdrawals, type WithdrawalForm } from "@/domain/withdrawal";
import { formatDate, formatRupiah, PAYOUT_DESCRIPTIONS } from "@/lib/format";
import { failure, finish, INVALID, OWNER_ONLY } from "./action-result";
import { currentSource } from "./current-source";
import { readReceipt } from "./read-receipt";
import { getViewer, requireAccess, type Viewer } from "./viewer";

const text = z.string().max(400);
const cashForm = z.object({
  id: text,
  date: text,
  categoryId: text,
  description: text,
  qty: text,
  amount: text,
  walletId: text,
  payee: text,
  reference: text,
  note: text,
  payoutMonth: text,
  payoutUsd: text,
  payoutKind: text,
  payoutGross: text,
  payoutAccountId: text,
  confirmed: text,
});
const withdrawalForm = z.object({
  kind: z.enum(["gift", "sosbuzz"]),
  month: text,
  date: text,
  categoryId: text,
  rows: z.array(z.object({ accountId: text, walletId: text, gross: text, received: text })).max(MAX_WITHDRAWALS * 2),
});
const texts = z.array(text).max(MAX_ITEMS * 2);
const itemsForm = z.object({ cashId: text, month: text.refine(isMonth), names: texts, qtys: texts, prices: texts });
const transferForm = z.object({ id: text, date: text, fromId: text, toId: text, amount: text, note: text });
const walletForm = z.object({ id: text, name: text, type: text, status: text });
const categoryForm = z.object({ id: text, name: text, type: text, groupName: text, isSensitive: text, inProfitLoss: text });
const monthForm = z.object({ month: text, amount: text });

/** Kasnya sudah tersimpan, jadi foto yang gagal hanya diberitahukan. */
async function attachReceipt(viewer: Viewer, cashId: string, photo: Uint8Array<ArrayBuffer>): Promise<string> {
  try {
    const result = await currentSource().saveReceipt(viewer, cashId, photo);
    return result.ok ? "" : ` Notanya belum: ${result.error}`;
  } catch (error) {
    console.error(error);
    return " Notanya belum terunggah. Tambahkan lagi lewat tombol + Nota.";
  }
}

export async function saveCash(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireAccess("cash");
  const fields = cashForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const cash = parseCash(fields.data);
  if (!cash.ok) return failure(cash.error);
  const file = form.get("photo");
  const photo = file instanceof File && file.size > 0 ? await readReceipt(file) : null;
  if (photo && !photo.ok) return failure(photo.error);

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
  const fixed = form.get("fixType") === "yes" ? (await currentSource().listCashCategories(viewer)).find((c) => c.id === input.categoryId) : undefined;
  const saved = await currentSource().saveCash(viewer, id, input, fixed?.type);
  const receiptProblem = saved.ok && photo ? await attachReceipt(viewer, saved.id, photo.value) : "";
  return finish(saved, `Tersimpan untuk ${formatDate(input.date)}.${receiptProblem}`);
}

/** Isi nota. Nominal kasnya dibaca ulang dari data, bukan dari form. */
export async function saveCashItems(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireAccess("cash");
  const fields = itemsForm.safeParse({
    cashId: form.get("cashId"),
    month: form.get("month"),
    names: form.getAll("itemName"),
    qtys: form.getAll("itemQty"),
    prices: form.getAll("itemPrice"),
  });
  if (!fields.success) return INVALID;
  const { cashId, month, names, qtys, prices } = fields.data;
  const cash = (await currentSource().listCashByMonth(viewer, month)).find((t) => t.id === cashId);
  if (!cash) return failure("Transaksi tidak ditemukan. Muat ulang halaman.");
  const items = parseItems(names.map((name, i) => ({ name, qty: qtys[i] ?? "", price: prices[i] ?? "" })), cashValue(cash));
  if (!items.ok) return failure(items.error);
  return finish(await currentSource().saveCashItems(viewer, cashId, items.value), `Isi nota ${cash.code} tersimpan.`);
}

/** Banyak akun sekaligus. `confirmed` adalah persetujuan dari jawaban sebelumnya. */
export async function saveWithdrawals(form: WithdrawalForm, confirmed: string): Promise<FormState> {
  const viewer = await requireAccess("cash");
  const fields = withdrawalForm.safeParse(form);
  if (!fields.success) return INVALID;
  const accounts = await currentSource().listAccounts(viewer);
  const parsed = parseWithdrawals(fields.data, accounts, PAYOUT_DESCRIPTIONS[fields.data.kind]);
  if (!parsed.ok) return failure(parsed.error);
  const inputs = parsed.value;
  const existing = await currentSource().listCashByMonth(viewer, monthOf(fields.data.date));
  const same = inputs.flatMap((input) => findSameCash(input, null, existing) ?? []);
  const approval = inputs.map((i) => `${i.date}|${i.categoryId}|${i.payoutAccountId}|${i.amount}`).join();
  if (same.length > 0 && confirmed !== approval) {
    const codes = [...new Set(same.map((t) => t.code))].join(", ");
    const message = `Mungkin sudah pernah dicatat, karena tanggal, kategori, dan jumlahnya sama dengan ${codes}. Kalau memang tarikan berbeda, tekan Tetap simpan.`;
    return { status: "confirm", message, confirmed: approval };
  }
  return finish(await currentSource().addCash(viewer, inputs), `${inputs.length} tarikan tersimpan untuk ${formatDate(fields.data.date)}.`);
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

export async function saveTransfer(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = transferForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const transfer = parseTransfer(fields.data);
  if (!transfer.ok) return failure(transfer.error);
  return finish(await currentSource().saveTransfer(viewer, fields.data.id || null, transfer.value), "Transfer tersimpan.");
}

export async function saveWallet(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = walletForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const wallet = parseWallet(fields.data);
  if (!wallet.ok) return failure(wallet.error);
  return finish(await currentSource().saveWallet(viewer, fields.data.id || null, wallet.value), "Rekening tersimpan.");
}

export async function saveCategory(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = categoryForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const category = parseCategory(fields.data);
  if (!category.ok) return failure(category.error);
  return finish(await currentSource().saveCategory(viewer, fields.data.id || null, category.value), "Kategori tersimpan.");
}
