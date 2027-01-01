import { Fragment } from "react";
import { NUMBER_CELL } from "@/components/styles";
import { profitMatrix, type MatrixGroup } from "@/domain/finance-report";
import type { CashCategory } from "@/domain/types";
import { calmName, formatMonth, formatRupiah } from "@/lib/format";
import type { HistoryData } from "../lib/load-history";

const NAME = "sticky left-0 bg-card px-1 py-2 text-left sm:px-2";

function Row({ name, values, className = "", nameClass = "" }: { name: string; values: number[]; className?: string; nameClass?: string }) {
  return (
    <tr className={className}>
      <td className={`${NAME} ${nameClass}`}>{name}</td>
      {values.map((value, i) => (
        <td key={i} className={`${NUMBER_CELL} ${value < 0 ? "text-danger" : ""}`}>
          {value === 0 ? "-" : formatRupiah(value)}
        </td>
      ))}
    </tr>
  );
}

function Section({ title, total, section }: { title: string; total: string; section: { groups: MatrixGroup[]; total: number[] } }) {
  return (
    <tbody>
      <tr>
        <th colSpan={section.total.length + 1} scope="rowgroup" className="px-1 pt-4 pb-2 text-left text-xs text-muted sm:px-2">
          {title}
        </th>
      </tr>
      {section.groups.map((group) => (
        <Fragment key={group.key}>
          <Row name={calmName(group.name)} values={group.values} className="border-t border-line font-semibold" />
          {group.lines.map((line) => (
            <Row key={line.key} name={line.name} values={line.values} nameClass="pl-5 sm:pl-5" />
          ))}
        </Fragment>
      ))}
      <Row name={total} values={section.total} className="border-t border-muted font-bold" />
    </tbody>
  );
}

/** Laba rugi beberapa bulan berdampingan, terlama di kiri. */
export function ProfitMatrix({ months, categories }: { months: HistoryData["months"]; categories: CashCategory[] }) {
  const { income, expense, profit } = profitMatrix(months, categories);
  return (
    <div className="overflow-x-auto">
      <table className="w-full tabular-nums">
        <thead className="border-b border-line text-xs text-muted">
          <tr>
            <th className={NAME}>Keterangan</th>
            {months.map(({ month }) => (
              <th key={month} className={NUMBER_CELL}>
                {formatMonth(month)}
              </th>
            ))}
          </tr>
        </thead>
        <Section title="Pendapatan" total="Total pendapatan" section={income} />
        <Section title="Biaya" total="Total biaya" section={expense} />
        <tbody>
          <Row name="Laba bersih" values={profit} className="border-t-2 border-ink font-bold" />
        </tbody>
      </table>
    </div>
  );
}
