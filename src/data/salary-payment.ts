/** Pemeriksaan pembayaran gaji yang sama untuk host dan karyawan. Dipakai Server Action. */
import { z } from "zod";
import { isDate, isMonth } from "@/domain/calendar";
import { debtCategories } from "@/domain/debt";
import type { Checked } from "@/domain/finance-input";
import { fail } from "@/domain/parse-result";
import { allocateAdvance, salaryCategories } from "@/domain/payroll";
import type { CashCategory, Debt } from "@/domain/types";
import { formatMonth } from "@/lib/format";
import type { SalaryCash } from "./payroll-source";

const text = z.string().max(400);
const paymentForm = z.object({ personId: text, month: text, net: text, date: text, walletId: text, categoryId: text, repayCategoryId: text });
export type PaymentForm = z.infer<typeof paymentForm>;

export function readPaymentForm(form: FormData): Checked<PaymentForm> {
  const fields = paymentForm.safeParse(Object.fromEntries(form));
  if (!fields.success || !isMonth(fields.data.month)) return fail("Isian tidak valid. Muat ulang halaman.");
  if (!isDate(fields.data.date)) return fail("Pilih tanggal.");
  if (!fields.data.walletId) return fail("Pilih rekening.");
  return { ok: true, value: fields.data };
}

interface SalarySource {
  person: { id: string; name: string };
  /** Dihitung ulang di server. Angka dari form hanya untuk memastikan yang dilihat owner masih sama. */
  amounts: { net: number; advance: number };
  debts: Debt[];
  categories: CashCategory[];
  /** Awal keterangan di Kas. */
  label?: string;
}

export function prepareSalaryCash(form: PaymentForm, { person, amounts, debts, categories, label = "Gaji" }: SalarySource): Checked<SalaryCash> {
  const { month, date, walletId, categoryId, repayCategoryId } = form;
  if (String(amounts.net) !== form.net) return fail("Angkanya baru saja berubah. Muat ulang halaman, lalu periksa lagi.");
  if (!salaryCategories(categories).some((c) => c.id === categoryId)) return fail("Pilih kategori uang keluar.");
  const { advance } = amounts;
  const repayments = allocateAdvance(debts, person.id, advance);
  if (!repayments) return fail("Potongan kasbon lebih besar dari sisa kasbonnya.");
  if (advance > 0 && !debtCategories(categories, "advance", "income").some((c) => c.id === repayCategoryId)) {
    return fail("Pilih kategori pelunasan kasbon.");
  }
  const description = `${label} ${formatMonth(month)} ${person.name}`;
  return { ok: true, value: { month, date, description, walletId, categoryId, repayCategoryId: advance > 0 ? repayCategoryId : null, repayments } };
}
