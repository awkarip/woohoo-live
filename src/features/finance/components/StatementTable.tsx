import Link from "next/link";
import { NUMBER_CELL } from "@/components/styles";
import type { Amounts, IncomeStatement } from "@/domain/income-statement";
import type { ProfitLine } from "@/domain/profit-loss";
import { shortChange } from "@/lib/compare";
import { calmName, formatPercent, formatRupiah } from "@/lib/format";
import { FoldRows } from "./FoldRows";

const NAME = "px-1 py-2 text-left sm:px-2";
const EXTRA = `${NUMBER_CELL} text-muted max-md:hidden`;

interface RowProps {
  name: string;
  value: Amounts;
  /** Pendapatan bersih, untuk menghitung porsinya. */
  income: number;
  /** Ditulis minus, karena mengurangi laba. */
  isCost?: boolean;
  kind?: "line" | "group" | "total" | "final";
  href?: string;
  /** Kolom pembanding disembunyikan kalau masa sebelumnya kosong. */
  isCompared: boolean;
}

const STYLES = { line: "", group: "text-muted", total: "border-t border-line bg-page font-bold", final: "border-t-2 border-ink text-base font-bold" };

function Cells({ value, income, isCost = false, isCompared }: Pick<RowProps, "value" | "income" | "isCost" | "isCompared">) {
  const money = (amount: number) => formatRupiah(isCost && amount !== 0 ? -amount : amount);
  return (
    <>
      <td className={NUMBER_CELL}>{money(value.current)}</td>
      <td className={EXTRA}>{income === 0 ? "-" : formatPercent((value.current / income) * 100)}</td>
      {isCompared && <td className={EXTRA}>{money(value.previous)}</td>}
      {isCompared && <td className={EXTRA}>{value.previous === 0 ? "-" : shortChange(value.current, value.previous)}</td>}
    </>
  );
}

function Row({ name, kind = "line", href, ...numbers }: RowProps) {
  const { value } = numbers;
  const tone = kind === "final" ? (value.current < 0 ? "text-danger" : "text-good") : "";
  return (
    <tr className={`${STYLES[kind]} ${tone}`}>
      <td className={`${NAME} ${kind === "line" ? "pl-4 sm:pl-5" : ""}`}>
        {href && value.current !== 0 ? (
          <Link href={href} className="underline decoration-line underline-offset-4 hover:text-accent">
            {name}
          </Link>
        ) : (
          name
        )}
      </td>
      <Cells {...numbers} />
    </tr>
  );
}

const Heading = ({ children }: { children: React.ReactNode }) => (
  <tr>
    <th colSpan={5} scope="rowgroup" className={`${NAME} pt-4 text-xs text-muted`}>
      {children}
    </th>
  </tr>
);

interface StatementTableProps {
  statement: IncomeStatement;
  periods: { current: string; previous: string };
  /** Alamat laporan di balik satu kategori. Tanpa ini hanya jumlah tiap bagian yang tampil. */
  hrefOf?: (type: "income" | "expense", categoryId: string) => string;
}

/** Dari pendapatan turun ke laba bersih, dengan jumlah di tiap tahapnya. */
export function StatementTable({ statement: s, periods, hrefOf }: StatementTableProps) {
  const income = s.netIncome.current;
  const gross = { current: s.netIncome.current + s.deduction.current, previous: s.netIncome.previous + s.deduction.previous };
  const hasDeduction = s.deduction.current !== 0 || s.deduction.previous !== 0;
  const isCompared = gross.previous !== 0 || s.salaryTotal.previous !== 0 || s.officeTotal.previous !== 0;
  const base = { income, isCompared };
  const line = (type: "income" | "expense", { key, name, current, previous }: ProfitLine) => (
    <Row key={key} name={name} value={{ current, previous }} {...base} isCost={type === "expense"} href={hrefOf?.(type, key.slice(type.length + 1))} />
  );
  return (
    <div className="overflow-x-auto">
      <table className="w-full tabular-nums">
        <thead className="border-b border-line text-xs text-muted">
          <tr>
            <th className={NAME}>Keterangan</th>
            <th className={NUMBER_CELL}>{periods.current}</th>
            <th className={EXTRA}>% pendapatan</th>
            {isCompared && <th className={EXTRA}>{periods.previous}</th>}
            {isCompared && <th className={EXTRA}>Perubahan</th>}
          </tr>
        </thead>
        <tbody>
          {hrefOf && <Heading>1. Pendapatan usaha</Heading>}
          {hrefOf ? s.gross.map((l) => line("income", l)) : hasDeduction && <Row name="Pendapatan kotor" value={gross} {...base} />}
          {hasDeduction && <Row name="Potongan saat ditarik" value={s.deduction} {...base} isCost />}
          <Row name="Pendapatan bersih" value={s.netIncome} {...base} kind="total" />
          {hrefOf && <Heading>2. Gaji dan komisi</Heading>}
          {hrefOf ? s.salary.map((l) => line("expense", l)) : <Row name="Gaji dan komisi" value={s.salaryTotal} {...base} isCost />}
          {hrefOf && <Row name="Total gaji" value={s.salaryTotal} {...base} isCost kind="group" />}
          <Row name="Laba setelah gaji" value={s.afterSalary} {...base} kind="total" />
          {hrefOf && <Heading>3. Biaya operasional</Heading>}
          {hrefOf ? (
            s.office.map((g) => (
              <FoldRows key={g.name} name={calmName(g.name)} nameClass={NAME} cells={<Cells value={g} {...base} isCost />}>
                {g.lines.map((l) => line("expense", l))}
              </FoldRows>
            ))
          ) : (
            s.office.map((g) => <Row key={g.name} name={calmName(g.name)} value={g} {...base} isCost />)
          )}
          <Row name="Total biaya operasional" value={s.officeTotal} {...base} isCost kind="total" />
          <Row name={s.profit.current < 0 ? "Rugi bersih" : "Laba bersih"} value={s.profit} {...base} kind="final" />
        </tbody>
      </table>
    </div>
  );
}
