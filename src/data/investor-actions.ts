"use server";

import { z } from "zod";
import { canSeeFinance } from "@/domain/finance";
import { EMPTY_PAYOUT, parseCash } from "@/domain/finance-input";
import type { FormState } from "@/domain/form-state";
import { investorCapital, investorCategories, parseInvestor } from "@/domain/investor";
import { formatRupiah } from "@/lib/format";
import { failure, finish, INVALID, OWNER_ONLY } from "./action-result";
import { currentSource } from "./current-source";
import { getViewer } from "./viewer";

const text = z.string().max(400);
const investorForm = z.object({ id: text, name: text, note: text, status: text });
const cashForm = z.object({
  investorId: text,
  type: z.enum(["income", "expense"]),
  date: text,
  amount: text,
  walletId: text,
  categoryId: text,
  reference: text,
});

export async function saveInvestor(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = investorForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const investor = parseInvestor(fields.data);
  if (!investor.ok) return failure(investor.error);
  return finish(await currentSource().saveInvestor(viewer, fields.data.id || null, investor.value), `${investor.value.name} tersimpan.`);
}

export async function saveInvestorCash(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = cashForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const { investorId, type, ...rest } = fields.data;
  const [investors, categories] = await Promise.all([currentSource().listInvestors(viewer), currentSource().listCashCategories(viewer)]);
  const investor = investors.find((i) => i.id === investorId);
  if (!investor) return INVALID;

  const description = `${type === "income" ? "Modal dari" : "Pengembalian modal"} ${investor.name}`;
  const cash = parseCash({ ...rest, description, payee: investor.name, qty: "1", note: "", ...EMPTY_PAYOUT });
  if (!cash.ok) return failure(cash.error);
  if (!investorCategories(categories, type).some((c) => c.id === cash.value.categoryId)) return failure("Pilih kategori dari daftar.");
  const { remaining } = investorCapital(investor);
  if (type === "expense" && cash.value.amount > remaining) return failure(`Sisa modalnya ${formatRupiah(remaining)}.`);
  return finish(await currentSource().addInvestorCash(viewer, investorId, cash.value), type === "income" ? "Modal tercatat." : "Pengembalian tercatat.");
}
