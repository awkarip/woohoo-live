import { SortHeader } from "@/components/SortHeader";
import { revenueRupiah } from "@/domain/finance";
import {
  coinsPerHour,
  recapTotals,
  type RecapRow,
  type RecapSortKey,
  type RecapTotals,
  type RecapView,
} from "@/domain/recap";
import { formatMinutes, formatMonth, formatNumber, formatRupiah } from "@/lib/format";
import type { SortDirection } from "@/lib/search-params";

interface Column {
  key: RecapSortKey;
  label: string;
  value: (row: RecapTotals) => string;
}

interface RecapTableProps {
  rows: RecapRow[];
  view: RecapView;
  label: (key: string) => string;
  rate: number | null;
  previousMonth: string;
  sort: RecapSortKey;
  direction: SortDirection;
  hrefFor: (key: RecapSortKey, direction: SortDirection) => string;
}

const KEY_LABEL: Record<RecapView, string> = { host: "Host", account: "Akun", day: "Tanggal" };
const PRESENT_LABEL: Record<RecapView, string> = { host: "Hadir", account: "Live", day: "Host hadir" };

const orDash = (count: number) => (count ? formatNumber(count) : "-");

const ATTENDANCE: Column[] = [
  { key: "sick", label: "Sakit", value: (row) => orDash(row.sick) },
  { key: "leave", label: "Izin", value: (row) => orDash(row.leave) },
  { key: "off", label: "Libur", value: (row) => orDash(row.off) },
  { key: "absent", label: "Tanpa ket.", value: (row) => orDash(row.absent) },
  { key: "lateMin", label: "Terlambat", value: (row) => (row.lateMin ? formatMinutes(row.lateMin) : "-") },
];

function perHour(row: RecapTotals): string {
  const value = coinsPerHour(row);
  return value === null ? "-" : formatNumber(value);
}

function columnsFor(view: RecapView, rate: number | null, previousMonth: string, hasPrevious: boolean): Column[] {
  return [
    { key: "present", label: PRESENT_LABEL[view], value: (row) => formatNumber(row.present) },
    ...(view === "account" ? [] : ATTENDANCE),
    { key: "durationMin", label: "Durasi", value: (row) => formatMinutes(row.durationMin) },
    { key: "coins", label: "Koin", value: (row) => formatNumber(row.coins) },
    // Tanggal di bulan lalu bukan pembanding, karena harinya berbeda. Bulan lalu yang kosong juga tidak ditampilkan.
    ...(view === "day" || !hasPrevious ? [] : [{ key: "previousCoins" as const, label: `Koin ${formatMonth(previousMonth)}`, value: (row: RecapTotals) => orDash(row.previousCoins) }]),
    { key: "coinsPerHour", label: "Koin per jam", value: perHour },
    {
      key: "usd",
      label: "Omzet",
      value: (row) => (rate === null ? "Kurs kosong" : formatRupiah(revenueRupiah(row.usd, rate))),
    },
  ];
}

export function RecapTable({ rows, view, label, rate, previousMonth, sort, direction, hrefFor }: RecapTableProps) {
  const totals = recapTotals(rows);
  const columns = columnsFor(view, rate, previousMonth, totals.previousCoins > 0);

  const header = (key: RecapSortKey, text: string) => {
    const firstClick: SortDirection = key === "key" ? "asc" : "desc";
    const reversed: SortDirection = direction === "asc" ? "desc" : "asc";
    return (
      <SortHeader
        key={key}
        label={text}
        numeric={key !== "key"}
        direction={key === sort ? direction : null}
        href={hrefFor(key, key === sort ? reversed : firstClick)}
      />
    );
  };
  const cells = (row: RecapTotals) =>
    columns.map((column) => (
      <td key={column.key} className="p-2 text-right whitespace-nowrap">
        {column.value(row)}
      </td>
    ));

  return (
    <div className="overflow-x-auto">
      <table className="w-full tabular-nums">
        <thead className="border-b border-line text-xs text-muted">
          <tr>
            {header("key", KEY_LABEL[view])}
            {columns.map((column) => header(column.key, column.label))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.key}>
              <td className="p-2 font-bold whitespace-nowrap">{label(row.key)}</td>
              {cells(row)}
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t border-line font-bold">
          <tr>
            <td className="p-2">Total</td>
            {cells(totals)}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
