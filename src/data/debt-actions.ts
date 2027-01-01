"use server";

import { z } from "zod";
import { debtCategories, debtRemaining, principalType, settlementType } from "@/domain/debt";
import { canSeeFinance } from "@/domain/finance";
import { EMPTY_PAYOUT, parseCash, parseDebt } from "@/domain/finance-input";
import type { FormState } from "@/domain/form-state";
import { DEBT_LABELS, formatRupiah } from "@/lib/format";
import { failure, finish, INVALID, OWNER_ONLY } from "./action-result";
import { currentSource } from "./current-source";
import { getViewer } from "./viewer";

const text = z.string().max(400);
const debtForm = z.object({
  id: text,
  kind: text,
  /** "host:ID" atau "staff:ID". Kosong kalau bukan keduanya. */
  person: text,
  party: text,
  date: text,
  dueDate: text,
  amount: text,
  note: text,
  status: text,
  walletId: text,
  categoryId: text,
});
const paymentForm = z.object({ debtId: text, name: text, date: text, amount: text, walletId: text, categoryId: text, reference: text });

export async function saveDebt(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = debtForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const [personKind, personId = ""] = fields.data.person.split(":");
  const debt = parseDebt({ ...fields.data, hostId: personKind === "host" ? personId : "", staffId: personKind === "staff" ? personId : "" });
  if (!debt.ok) return failure(debt.error);

  const { id, walletId, categoryId } = fields.data;
  const { kind } = debt.value;
  const disbursement = !id && kind === "advance" && walletId ? { walletId, categoryId } : null;
  if (disbursement) {
    const allowed = debtCategories(await currentSource().listCashCategories(viewer), kind, principalType(kind));
    if (!allowed.some((c) => c.id === categoryId)) return failure("Pilih kategori kasbon.");
  }
  const result = await currentSource().saveDebt(viewer, id || null, debt.value, disbursement);
  return finish(result, `${DEBT_LABELS[kind]} tersimpan.`);
}

export async function payDebt(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = paymentForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;

  const debt = (await currentSource().listDebts(viewer, "9999-12-31")).find((d) => d.id === fields.data.debtId);
  if (!debt) return failure("Tagihan ini sudah lunas atau tidak ditemukan. Muat ulang halaman.");
  const { debtId, name, ...rest } = fields.data;
  const payee = name.slice(0, 100);
  const description = `Pembayaran ${debt.code} ${payee}`;
  const cash = parseCash({ ...rest, description, payee, qty: "1", note: "", ...EMPTY_PAYOUT });
  if (!cash.ok) return failure(cash.error);
  const remaining = debtRemaining(debt);
  if (cash.value.amount > remaining) return failure(`Sisa tagihannya ${formatRupiah(remaining)}.`);
  const allowed = debtCategories(await currentSource().listCashCategories(viewer), debt.kind, settlementType(debt.kind));
  if (!allowed.some((c) => c.id === cash.value.categoryId)) return failure("Pilih kategori dari daftar.");

  const isPaid = cash.value.amount === remaining;
  return finish(await currentSource().payDebt(viewer, debtId, cash.value), isPaid ? `${debt.code} lunas.` : `Pembayaran ${debt.code} tersimpan.`);
}
