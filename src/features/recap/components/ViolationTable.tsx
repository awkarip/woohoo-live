import Link from "next/link";
import type { ViolationRow } from "@/domain/violation";
import { formatDay, formatNumber, formatUsd } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";

interface ViolationTableProps {
  rows: ViolationRow[];
  hostLabel: (key: string) => string;
  accountLabel: (key: string) => string;
}

export function ViolationTable({ rows, hostLabel, accountLabel }: ViolationTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full tabular-nums">
        <thead className="border-b border-line text-left text-xs whitespace-nowrap text-muted">
          <tr>
            <th className="p-2">Tanggal</th>
            <th className="p-2">Host</th>
            <th className="p-2">Akun</th>
            <th className="p-2">Pelanggaran</th>
            <th className="p-2 text-right">Koin</th>
            <th className="p-2 text-right">USD</th>
            <th className="p-2 text-right">USD berkurang</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.key}>
              <td className="px-2 py-1.5 whitespace-nowrap">
                <Link href={hrefWith(ROUTES.sessions, { date: row.date })} className="font-semibold text-accent">
                  {formatDay(row.date)}
                </Link>
              </td>
              <td className="px-2 py-1.5 font-semibold whitespace-nowrap">{hostLabel(row.hostId)}</td>
              <td className="px-2 py-1.5 whitespace-nowrap">{accountLabel(row.accountId ?? "")}</td>
              <td className="min-w-32 px-2 py-1.5">{row.violation}</td>
              <td className="px-2 py-1.5 text-right">{formatNumber(row.coins)}</td>
              <td className="px-2 py-1.5 text-right">{formatUsd(row.usd)}</td>
              <td className="px-2 py-1.5 text-right">{formatUsd(row.lostUsd)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
