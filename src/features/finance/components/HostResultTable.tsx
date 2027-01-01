import Link from "next/link";
import { SortHeader } from "@/components/SortHeader";
import type { HostResult, HostSort } from "@/domain/host-result";
import { formatMinutes, formatNumber, formatPercent, formatRupiah } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith, type SortDirection } from "@/lib/search-params";

const CELL = "px-2 py-2 text-right whitespace-nowrap";
const money = (value: number | null) => (value === null ? "-" : formatRupiah(value));

const COLUMNS: { key: HostSort; label: string; value: (row: HostResult) => string }[] = [
  { key: "present", label: "Hadir", value: (r) => formatNumber(r.present) },
  { key: "liveMin", label: "Jam live", value: (r) => formatMinutes(r.liveMin) },
  { key: "coins", label: "Koin", value: (r) => formatNumber(r.coins) },
  { key: "revenue", label: "Perkiraan omzet", value: (r) => money(r.revenue) },
  { key: "perHour", label: "Omzet per jam", value: (r) => money(r.perHour) },
  { key: "pay", label: "Gaji", value: (r) => money(r.pay) },
  { key: "payShare", label: "Gaji : omzet", value: (r) => (r.payShare === null ? "-" : formatPercent(r.payShare)) },
  { key: "result", label: "Hasil", value: (r) => money(r.result) },
];

interface HostResultTableProps {
  rows: HostResult[];
  totals: HostResult;
  month: string;
  sort: HostSort;
  direction: SortDirection;
}

export function HostResultTable({ rows, totals, month, sort, direction }: HostResultTableProps) {
  const header = (key: HostSort, label: string) => {
    const next = sort === key ? (direction === "desc" ? "asc" : "desc") : key === "name" ? "asc" : "desc";
    return <SortHeader key={key} label={label} numeric={key !== "name"} direction={sort === key ? direction : null} href={hrefWith(ROUTES.financeHosts, { month, sort: key, dir: next })} />;
  };
  const cells = (row: HostResult) =>
    COLUMNS.map(({ key, value }) => (
      <td key={key} className={`${CELL} ${key === "result" ? `font-semibold ${(row.result ?? 0) < 0 ? "text-danger" : ""}` : ""}`}>
        {value(row)}
      </td>
    ));
  // Kalau belum ada yang dibayar, tandanya sama di semua baris. Catatan di bawah tabel sudah menjelaskannya.
  const hasPaid = rows.some((row) => row.isPaid);
  return (
    <div className="overflow-x-auto">
      <table className="w-full tabular-nums">
        <thead className="border-b border-line text-xs text-muted">
          <tr>
            {header("name", "Host")}
            {COLUMNS.map(({ key, label }) => header(key, label))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.hostId} className="hover:bg-page">
              <td className="px-2 py-2 whitespace-nowrap">
                <Link href={hrefWith(ROUTES.payroll, { month, host: row.hostId })} className="font-medium hover:text-accent">
                  {row.name}
                </Link>
                {hasPaid && row.pay !== null && !row.isPaid && <span className="ml-1.5 text-xs text-muted">belum dibayar</span>}
              </td>
              {cells(row)}
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t border-muted font-bold">
          <tr>
            <td className="px-2 py-2">Total</td>
            {cells(totals)}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
