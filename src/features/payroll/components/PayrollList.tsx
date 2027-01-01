import Link from "next/link";
import { Card } from "@/components/Card";
import { KpiGrid } from "@/components/KpiGrid";
import { NUMBER_CELL } from "@/components/styles";
import { Tag } from "@/components/Tag";
import type { PayrollRow, PayslipAmounts } from "@/domain/payroll";
import { formatLabel, formatNumber, formatRupiah } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";

export function PayrollList({ rows, month }: { rows: PayrollRow[]; month: string }) {
  const sum = (list: PayrollRow[], pick: (a: PayslipAmounts) => number) => list.reduce((total, r) => total + pick(r.amounts), 0);
  const paid = rows.filter((r) => r.paid);
  const unpaid = rows.filter((r) => !r.paid);
  const minus = unpaid.filter((r) => r.amounts.net < 0);
  return (
    <>
      <KpiGrid
        cards={[
          { title: "Gaji kotor", value: formatRupiah(sum(rows, (a) => a.gross)), note: `${rows.length} host` },
          { title: "Total potongan", value: formatRupiah(sum(rows, (a) => a.deductions)), note: "Denda, kasbon, dan pajak" },
          { title: "Sudah dibayar", value: formatRupiah(sum(paid, (a) => a.net)), note: `${paid.length} host` },
          {
            title: "Belum dibayar",
            value: formatRupiah(sum(unpaid, (a) => Math.max(0, a.net))),
            note: minus.length ? `${unpaid.length} host, ${minus.length} gajinya minus` : `${unpaid.length} host`,
          },
        ]}
      />
      <Card title="Daftar gaji" subtitle="Dihitung dari Input Live dan aturan gaji. Klik nama host untuk membuka slipnya.">
        <div className="overflow-x-auto">
          <table className="w-full tabular-nums">
            <thead className="border-b border-line text-xs text-muted">
              <tr>
                <th className="px-1 py-2 text-left sm:px-2">Host</th>
                <th className={`${NUMBER_CELL} max-lg:hidden`}>Hadir</th>
                <th className={`${NUMBER_CELL} max-lg:hidden`}>Koin</th>
                <th className={`${NUMBER_CELL} max-sm:hidden`}>Gaji pokok</th>
                <th className={`${NUMBER_CELL} max-lg:hidden`}>Bonus</th>
                <th className={`${NUMBER_CELL} max-sm:hidden`}>Potongan</th>
                <th className={NUMBER_CELL}>Gaji bersih</th>
                <th className={NUMBER_CELL}>Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map(({ host, hostType, amounts, paid: payment, warnings }) => (
                <tr key={host.id}>
                  <td className="px-1 py-2 sm:px-2">
                    <Link href={hrefWith(ROUTES.payroll, { month, host: host.id })} className="font-semibold hover:text-accent">
                      {host.name}
                    </Link>
                    <span className="ml-1.5 text-xs text-muted max-sm:ml-0 max-sm:block">{formatLabel(hostType)}</span>
                  </td>
                  <td className={`${NUMBER_CELL} max-lg:hidden`}>{amounts.present}</td>
                  <td className={`${NUMBER_CELL} max-lg:hidden`}>{formatNumber(amounts.coins)}</td>
                  <td className={`${NUMBER_CELL} max-sm:hidden`}>{formatRupiah(amounts.base)}</td>
                  <td className={`${NUMBER_CELL} max-lg:hidden`}>{formatRupiah(amounts.gross - amounts.base)}</td>
                  <td className={`${NUMBER_CELL} max-sm:hidden`}>{formatRupiah(amounts.deductions)}</td>
                  <td className={`${NUMBER_CELL} font-bold ${amounts.net < 0 ? "text-danger" : ""}`}>{formatRupiah(amounts.net)}</td>
                  <td className={NUMBER_CELL}>
                    <Tag value={payment ? "DIBAYAR" : warnings.length ? "PERLU DICEK" : "SIAP DIBAYAR"} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
