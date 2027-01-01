"use server";

import { z } from "zod";
import { isMonth, monthOf, todayInJakarta } from "@/domain/calendar";
import { canSeeFinance } from "@/domain/finance";
import { parsePayslip } from "@/domain/finance-input";
import type { FormState } from "@/domain/form-state";
import { buildPayroll, paymentProblem } from "@/domain/payroll";
import { parsePayrollRules, RULE_FIELDS, type RuleKey } from "@/domain/payroll-rules";
import { failure, finish, INVALID, OWNER_ONLY } from "./action-result";
import { currentSource } from "./current-source";
import { prepareSalaryCash, readPaymentForm } from "./salary-payment";
import { getViewer } from "./viewer";

const text = z.string().max(400);
const rulesForm = z.record(z.enum(RULE_FIELDS.map((f) => f.key) as [RuleKey, ...RuleKey[]]), text);
const slipForm = z.object({
  hostId: text,
  month: text,
  baseOverride: text,
  saweria: text,
  extraBonus: text,
  tax: text,
  advance: text,
  note: text,
});

export async function savePayrollRules(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = rulesForm.safeParse(Object.fromEntries(RULE_FIELDS.map(({ key }) => [key, form.get(key)])));
  if (!fields.success) return INVALID;
  const rules = parsePayrollRules(fields.data);
  if (!rules.ok) return failure(rules.error);
  return finish(await currentSource().savePayrollRules(viewer, rules.value), "Aturan gaji tersimpan.");
}

export async function savePayslip(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = slipForm.safeParse(Object.fromEntries(form));
  if (!fields.success || !fields.data.hostId || !isMonth(fields.data.month)) return INVALID;
  const { hostId, month } = fields.data;
  const input = parsePayslip(fields.data);
  if (!input.ok) return failure(input.error);
  return finish(await currentSource().savePayslip(viewer, hostId, month, input.value), "Slip tersimpan.");
}

export async function payPayslip(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = readPaymentForm(form);
  if (!fields.ok) return failure(fields.error);
  const { personId, month } = fields.value;

  const source = currentSource();
  const [rules, hosts, sessions, payslips, debts, categories] = await Promise.all([
    source.getPayrollRules(viewer),
    source.listHosts(viewer),
    source.listSessionsByMonth(viewer, month),
    source.listPayslips(viewer, month),
    source.listDebts(viewer, "9999-12-31"),
    source.listCashCategories(viewer),
  ]);
  if (!rules) return failure("Isi aturan gaji dulu.");
  const rows = buildPayroll({ month, thisMonth: monthOf(todayInJakarta()), hosts, sessions, payslips, debts, rules });
  const row = rows.find((r) => r.host.id === personId);
  if (!row) return INVALID;
  const problem = paymentProblem(row);
  if (problem) return failure(problem);
  const { host, hostType, amounts } = row;
  const salary = prepareSalaryCash(fields.value, { person: host, amounts, debts, categories });
  if (!salary.ok) return failure(salary.error);
  const result = await source.payPayslip(viewer, { ...salary.value, hostId: host.id, hostType, amounts });
  return finish(result, `Gaji ${host.name} tercatat dibayar.`);
}
