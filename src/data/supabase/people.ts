/** Karyawan, investor, dan foto nota dari Supabase. */
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { monthOf } from "@/domain/calendar";
import type { Investor } from "@/domain/investor";
import { DIVISIONS, PAY_TYPES, type Staff, type StaffPayslip } from "@/domain/staff";
import { createDataClient } from "@/lib/supabase/server";
import type { PeopleSource } from "../people-source";
import { COUNT, fetchAll } from "./fetch-all";
import { cashNetOf, salaryArgs, SLIP_CASH, slipCash } from "./payroll";
import { CASH_COLUMNS, cashRow } from "./rows";
import { callSave, saveRow } from "./save-row";

const BUCKET = "receipts";
const status = z.enum(["AKTIF", "NONAKTIF"]);
const payType = z.enum(PAY_TYPES);

const staffRow = z
  .object({ id: z.string(), code: z.string(), name: z.string(), position: z.string(), division: z.enum(DIVISIONS).nullable(), pay_type: payType, rate: z.number(), status })
  .transform(({ pay_type, ...row }): Staff => ({ ...row, payType: pay_type }));

const detail = z.object({
  position: z.string(),
  amounts: z.object({
    payType,
    rate: z.number(),
    units: z.number(),
    base: z.number(),
    extra: z.number(),
    gross: z.number(),
    deduction: z.number(),
    advance: z.number(),
    tax: z.number(),
    deductions: z.number(),
    net: z.number(),
  }),
});

const payslipRow = z
  .object({
    staff_id: z.string(),
    month: z.string(),
    base_override: z.number().nullable(),
    units: z.number(),
    extra_bonus: z.number(),
    deduction: z.number(),
    tax: z.number(),
    advance: z.number(),
    note: z.string(),
    paid_on: z.string().nullable(),
    detail: detail.nullable(),
    cash_transactions: slipCash,
  })
  .transform((row): StaffPayslip => ({
    staffId: row.staff_id,
    month: monthOf(row.month),
    input: {
      baseOverride: row.base_override,
      units: row.units,
      extraBonus: row.extra_bonus,
      deduction: row.deduction,
      tax: row.tax,
      advance: row.advance,
      note: row.note,
    },
    paid: row.paid_on === null || row.detail === null ? null : { ...row.detail, date: row.paid_on, cashNet: cashNetOf(row.cash_transactions) },
  }));

const investorRow = z
  .object({ id: z.string(), code: z.string(), name: z.string(), note: z.string(), status, cash_transactions: z.array(cashRow) })
  .transform(({ cash_transactions, ...row }): Investor => ({ ...row, movements: cash_transactions }));

export const supabasePeople: PeopleSource = {
  async listStaff(viewer) {
    const supabase = await createDataClient();
    const data = await fetchAll("karyawan", (from, to) =>
      supabase
        .from("staff")
        .select("id, code, name, position, division, pay_type, rate, status", COUNT)
        .eq("agency_id", viewer.agencyId)
        .order("code")
        .range(from, to),
    );
    return z.array(staffRow).parse(data);
  },

  async saveStaff(viewer, id, { payType: pay_type, ...values }) {
    const duplicateMessage = `${values.name} sudah ada di daftar.`;
    return saveRow(await createDataClient(), viewer, { table: "staff", id, values: { ...values, pay_type }, duplicateMessage });
  },

  async listStaffPayslips(viewer, month) {
    const supabase = await createDataClient();
    const data = await fetchAll("slip karyawan", (from, to) =>
      supabase
        .from("payslips")
        .select(`staff_id, month, base_override, units, extra_bonus, deduction, tax, advance, note, paid_on, detail, ${SLIP_CASH}`, COUNT)
        .eq("agency_id", viewer.agencyId)
        .eq("month", `${month}-01`)
        .not("staff_id", "is", null)
        .order("code")
        .range(from, to),
    );
    return z.array(payslipRow).parse(data);
  },

  async saveStaffPayslip(viewer, staffId, month, input) {
    return callSave(await createDataClient(), "save_staff_payslip", {
      p_agency_id: viewer.agencyId,
      p_staff_id: staffId,
      p_month: `${month}-01`,
      p_input: {
        base_override: input.baseOverride,
        units: input.units,
        extra_bonus: input.extraBonus,
        deduction: input.deduction,
        tax: input.tax,
        advance: input.advance,
        note: input.note,
      },
    });
  },

  async payStaff(viewer, payment) {
    const { staffId, position, amounts } = payment;
    const args = salaryArgs(viewer, payment, { position, amounts });
    return callSave(await createDataClient(), "pay_payslip", { ...args, p_host_id: null, p_staff_id: staffId });
  },

  async listInvestors(viewer) {
    const supabase = await createDataClient();
    const data = await fetchAll("investor", (from, to) =>
      supabase
        .from("investors")
        .select(`id, code, name, note, status, cash_transactions(${CASH_COLUMNS})`, COUNT)
        .eq("agency_id", viewer.agencyId)
        .order("code")
        .range(from, to),
    );
    return z.array(investorRow).parse(data);
  },

  async saveInvestor(viewer, id, input) {
    const duplicateMessage = `${input.name} sudah ada di daftar.`;
    return saveRow(await createDataClient(), viewer, { table: "investors", id, values: { ...input }, duplicateMessage });
  },

  async addInvestorCash(viewer, investorId, input) {
    return saveRow(await createDataClient(), viewer, {
      table: "cash_transactions",
      id: null,
      values: {
        transaction_date: input.date,
        category_id: input.categoryId,
        description: input.description,
        amount: input.amount,
        wallet_id: input.walletId,
        payee: input.payee,
        reference: input.reference,
        investor_id: investorId,
      },
      duplicateMessage: "Data ini baru saja disimpan. Muat ulang halaman.",
    });
  },

  async getReceipt(viewer, cashId) {
    if (!z.uuid().safeParse(cashId).success) return null;
    const supabase = await createDataClient();
    const { data, error } = await supabase
      .from("cash_transactions")
      .select("receipt_path")
      .eq("agency_id", viewer.agencyId)
      .eq("id", cashId)
      .maybeSingle();
    if (error) throw new Error(`Gagal membaca nota: ${error.message}`);
    const path = z.object({ receipt_path: z.string().nullable() }).nullable().parse(data)?.receipt_path;
    if (!path) return null;
    const file = await supabase.storage.from(BUCKET).download(path);
    if (file.error) throw new Error(`Gagal mengunduh nota: ${file.error.message}`);
    return new Uint8Array(await file.data.arrayBuffer());
  },

  async saveReceipt(viewer, cashId, photo) {
    const supabase = await createDataClient();
    // Nama baru setiap kali, jadi foto lama tidak tertimpa.
    const path = `${viewer.agencyId}/${cashId}/${randomUUID()}.jpg`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, photo, { contentType: "image/jpeg" });
    if (error) throw new Error(`Gagal mengunggah nota: ${error.message}`);
    return saveRow(supabase, viewer, { table: "cash_transactions", id: cashId, values: { receipt_path: path }, duplicateMessage: "" });
  },
};
