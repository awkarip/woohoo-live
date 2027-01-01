"use server";

import { z } from "zod";
import { isMonth } from "@/domain/calendar";
import { canSeeFinance } from "@/domain/finance";
import type { FormState } from "@/domain/form-state";
import { buildStaffPayroll, parseStaff, parseStaffPayslip, staffPaymentProblem } from "@/domain/staff";
import { failure, finish, INVALID, OWNER_ONLY } from "./action-result";
import { currentSource } from "./current-source";
import { prepareSalaryCash, readPaymentForm } from "./salary-payment";
import { getViewer } from "./viewer";

const text = z.string().max(400);
const staffForm = z.object({ id: text, name: text, position: text, division: text, payType: text, rate: text, status: text });
const slipForm = z.object({
  staffId: text,
  month: text,
  baseOverride: text,
  units: text,
  extraBonus: text,
  deduction: text,
  tax: text,
  advance: text,
  note: text,
});

export async function saveStaff(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = staffForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const staff = parseStaff(fields.data);
  if (!staff.ok) return failure(staff.error);
  return finish(await currentSource().saveStaff(viewer, fields.data.id || null, staff.value), `${staff.value.name} tersimpan.`);
}

export async function saveStaffPayslip(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = slipForm.safeParse(Object.fromEntries(form));
  if (!fields.success || !fields.data.staffId || !isMonth(fields.data.month)) return INVALID;
  const { staffId, month } = fields.data;
  const input = parseStaffPayslip(fields.data);
  if (!input.ok) return failure(input.error);
  return finish(await currentSource().saveStaffPayslip(viewer, staffId, month, input.value), "Slip tersimpan.");
}

export async function payStaffPayslip(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = readPaymentForm(form);
  if (!fields.ok) return failure(fields.error);
  const { personId, month } = fields.value;

  const source = currentSource();
  const [staff, payslips, debts, categories] = await Promise.all([
    source.listStaff(viewer),
    source.listStaffPayslips(viewer, month),
    source.listDebts(viewer, "9999-12-31"),
    source.listCashCategories(viewer),
  ]);
  const row = buildStaffPayroll(staff, payslips, debts).find((r) => r.staff.id === personId);
  if (!row) return INVALID;
  const problem = staffPaymentProblem(row);
  if (problem) return failure(problem);
  const { staff: person, position, amounts } = row;
  const salary = prepareSalaryCash(fields.value, { person, amounts, debts, categories });
  if (!salary.ok) return failure(salary.error);
  const result = await source.payStaff(viewer, { ...salary.value, staffId: person.id, position, amounts });
  return finish(result, `Gaji ${person.name} tercatat dibayar.`);
}
