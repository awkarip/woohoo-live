/** Laba rugi berjenjang: pendapatan, potongan, gaji, operasional, lalu laba. Laba akhirnya selalu sama dengan `buildProfitLoss`. */
import { expenseGroup } from "./expense";
import { cashValue } from "./finance";
import { grossValue } from "./payout";
import type { ProfitGroup, ProfitLine, ProfitLoss } from "./profit-loss";
import type { CashCategory, CashTransaction } from "./types";

export interface Amounts {
  current: number;
  previous: number;
}

export interface IncomeStatement {
  /** Per kategori, sebelum potongan saat ditarik. */
  gross: ProfitLine[];
  /** Potongan saat ditarik dari TikTok. Nol kalau tidak dicatat. */
  deduction: Amounts;
  netIncome: Amounts;
  salary: ProfitLine[];
  salaryTotal: Amounts;
  afterSalary: Amounts;
  office: ProfitGroup[];
  officeTotal: Amounts;
  profit: Amounts;
}

const add = (items: Amounts[]): Amounts => ({ current: items.reduce((sum, i) => sum + i.current, 0), previous: items.reduce((sum, i) => sum + i.previous, 0) });
const subtract = (a: Amounts, b: Amounts): Amounts => ({ current: a.current - b.current, previous: a.previous - b.previous });

export function incomeStatement(report: ProfitLoss, current: CashTransaction[], previous: CashTransaction[], categories: CashCategory[]): IncomeStatement {
  const deducted = (cash: CashTransaction[], key: string) =>
    cash.reduce((sum, t) => (t.type === "income" && `income-${t.categoryId}` === key ? sum + grossValue(t) - cashValue(t) : sum), 0);
  const gross = report.income.groups.flatMap((g) => g.lines).map((line) => ({ ...line, current: line.current + deducted(current, line.key), previous: line.previous + deducted(previous, line.key) }));
  const netIncome = { current: report.income.current, previous: report.income.previous };

  const salaryKeys = new Set(categories.filter((c) => expenseGroup(c) === "salary").map((c) => `expense-${c.id}`));
  const salary = report.expense.groups.flatMap((g) => g.lines).filter((line) => salaryKeys.has(line.key));
  const office = report.expense.groups.flatMap((g): ProfitGroup[] => {
    const lines = g.lines.filter((line) => !salaryKeys.has(line.key));
    return lines.length === 0 ? [] : [{ name: g.name, lines, ...add(lines) }];
  });
  const salaryTotal = add(salary);
  const officeTotal = add(office);
  const afterSalary = subtract(netIncome, salaryTotal);
  return {
    gross: gross.toSorted((a, b) => b.current - a.current || b.previous - a.previous),
    deduction: subtract(add(gross), netIncome),
    netIncome,
    salary,
    salaryTotal,
    afterSalary,
    office,
    officeTotal,
    profit: subtract(afterSalary, officeTotal),
  };
}
