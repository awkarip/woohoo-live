/** Aturan dan slip gaji dari Supabase. */
import { z } from "zod";
import { monthOf } from "@/domain/calendar";
import type { Payslip, PayslipAmounts } from "@/domain/payroll";
import { RULE_FIELDS, type PayrollRules, type RuleKey } from "@/domain/payroll-rules";
import { createDataClient } from "@/lib/supabase/server";
import type { PayrollSource, SalaryCash } from "../payroll-source";
import type { Viewer } from "../viewer";
import { fetchAll } from "./fetch-all";
import { callSave } from "./save-row";

/** Kas yang dibuat saat slip dibayar. */
export const SLIP_CASH = "cash_transactions(type, qty, amount)";
export const slipCash = z.array(z.object({ type: z.enum(["income", "expense"]), qty: z.number(), amount: z.number() }));
export const cashNetOf = (cash: z.infer<typeof slipCash>): number =>
  cash.reduce((sum, t) => sum + (t.type === "expense" ? 1 : -1) * t.qty * t.amount, 0);

const COLUMNS = `host_id, month, base_override, saweria, extra_bonus, tax, advance, note, paid_on, detail, ${SLIP_CASH}`;

/** Argumen pay_payslip, selain siapa yang dibayar. */
export const salaryArgs = (viewer: Viewer, salary: SalaryCash, detail: object) => ({
  p_agency_id: viewer.agencyId,
  p_month: `${salary.month}-01`,
  p_paid_on: salary.date,
  p_detail: detail,
  p_description: salary.description,
  p_wallet_id: salary.walletId,
  p_category_id: salary.categoryId,
  p_repay_category_id: salary.repayCategoryId,
  p_repayments: salary.repayments.map((r) => ({ debt_id: r.debtId, amount: r.amount })),
});

const AMOUNT_KEYS = [
  "present", "sick", "leave", "off", "absent", "lateMin", "liveMin", "coins", "base", "sosbuzz", "validDay", "dailyCoin",
  "contractBonus", "extra", "gross", "lateFine", "absentFine", "violation", "advance", "tax", "deductions", "net",
] as const satisfies readonly (keyof PayslipAmounts)[];

const numbers = <K extends string>(keys: readonly K[]) => z.record(z.enum(keys as readonly [K, ...K[]]), z.number());

const rulesSchema: z.ZodType<PayrollRules> = numbers<RuleKey>(RULE_FIELDS.map((f) => f.key));
const detailSchema = z.object({
  hostType: z.enum(["KONTRAK", "PROBATION", "TRAINING", "BELUM DIISI"]),
  amounts: numbers(AMOUNT_KEYS),
});

const payslipRow = z
  .object({
    host_id: z.string(),
    month: z.string(),
    base_override: z.number().nullable(),
    saweria: z.number(),
    extra_bonus: z.number(),
    tax: z.number(),
    advance: z.number(),
    note: z.string(),
    paid_on: z.string().nullable(),
    detail: detailSchema.nullable(),
    cash_transactions: slipCash,
  })
  .transform(
    (row): Payslip => ({
      hostId: row.host_id,
      month: monthOf(row.month),
      input: {
        baseOverride: row.base_override,
        saweria: row.saweria,
        extraBonus: row.extra_bonus,
        tax: row.tax,
        advance: row.advance,
        note: row.note,
      },
      paid:
        row.paid_on === null || row.detail === null
          ? null
          : {
              ...row.detail,
              date: row.paid_on,
              cashNet: cashNetOf(row.cash_transactions),
            },
    }),
  );

export const supabasePayroll: PayrollSource = {
  async getPayrollRules(viewer) {
    const supabase = await createDataClient();
    const { data, error } = await supabase.from("payroll_rules").select("rules").eq("agency_id", viewer.agencyId).maybeSingle();
    if (error) throw new Error(`Gagal membaca aturan gaji: ${error.message}`);
    return z.object({ rules: rulesSchema }).nullable().parse(data)?.rules ?? null;
  },

  async savePayrollRules(viewer, rules) {
    return callSave(await createDataClient(), "save_payroll_rules", { p_agency_id: viewer.agencyId, p_rules: rules });
  },

  async listPayslips(viewer, month) {
    const supabase = await createDataClient();
    const data = await fetchAll("slip gaji", (from, to) =>
      supabase
        .from("payslips")
        .select(COLUMNS, { count: "exact" })
        .eq("agency_id", viewer.agencyId)
        .eq("month", `${month}-01`)
        .not("host_id", "is", null)
        .order("code")
        .range(from, to),
    );
    return z.array(payslipRow).parse(data);
  },

  async savePayslip(viewer, hostId, month, input) {
    return callSave(await createDataClient(), "save_payslip", {
      p_agency_id: viewer.agencyId,
      p_host_id: hostId,
      p_month: `${month}-01`,
      p_input: {
        base_override: input.baseOverride,
        saweria: input.saweria,
        extra_bonus: input.extraBonus,
        tax: input.tax,
        advance: input.advance,
        note: input.note,
      },
    });
  },

  async payPayslip(viewer, payment) {
    const { hostId, hostType, amounts } = payment;
    const args = salaryArgs(viewer, payment, { hostType, amounts });
    return callSave(await createDataClient(), "pay_payslip", { ...args, p_host_id: hostId, p_staff_id: null });
  },
};
