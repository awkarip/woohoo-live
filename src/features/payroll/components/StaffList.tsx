import Link from "next/link";
import { Card } from "@/components/Card";
import { KpiGrid } from "@/components/KpiGrid";
import { NUMBER_CELL } from "@/components/styles";
import { Tag } from "@/components/Tag";
import { staffPaymentProblem, type Staff, type StaffPayrollRow } from "@/domain/staff";
import { formatRupiah, PAY_TYPE_LABELS } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";
import { InactiveList } from "./InactiveList";
import { StaffDialog } from "./StaffDialog";

export function StaffList({ rows, inactive, month }: { rows: StaffPayrollRow[]; inactive: Staff[]; month: string }) {
  const sum = (list: StaffPayrollRow[]) => list.reduce((total, r) => total + Math.max(0, r.amounts.net), 0);
  const paid = rows.filter((r) => r.paid);
  const unpaid = rows.filter((r) => !r.paid);
  return (
    <>
      <KpiGrid
        cards={[
          { title: "Total gaji bersih", value: formatRupiah(sum(rows)), note: `${rows.length} karyawan` },
          { title: "Sudah dibayar", value: formatRupiah(sum(paid)), note: `${paid.length} karyawan` },
          { title: "Belum dibayar", value: formatRupiah(sum(unpaid)), note: `${unpaid.length} karyawan` },
        ]}
      />
      <Card title="Daftar karyawan" subtitle="Klik nama untuk mengisi hari kerja, bonus, dan membayar gajinya." action={<StaffDialog />}>
        {rows.length === 0 && <p className="py-4 text-center text-muted">Belum ada karyawan.</p>}
        {rows.length > 0 && (
          <div className="relative overflow-x-auto">
            <table className="w-full tabular-nums">
              <thead className="border-b border-line text-xs text-muted">
                <tr>
                  <th className="px-1 py-2 text-left sm:px-2">Karyawan</th>
                  <th className={`${NUMBER_CELL} max-lg:hidden`}>Gaji pokok</th>
                  <th className={`${NUMBER_CELL} max-lg:hidden`}>Bonus</th>
                  <th className={`${NUMBER_CELL} max-lg:hidden`}>Potongan</th>
                  <th className={NUMBER_CELL}>Gaji bersih</th>
                  <th className={`${NUMBER_CELL} max-sm:hidden`}>Status</th>
                  <th className={NUMBER_CELL}>
                    <span className="sr-only">Ubah</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((row) => {
                  const { staff, position, amounts } = row;
                  const status = row.paid ? "DIBAYAR" : staffPaymentProblem(row) ? "PERLU DICEK" : "SIAP DIBAYAR";
                  return (
                    <tr key={staff.id}>
                      <td className="px-1 py-2 sm:px-2">
                        <Link href={hrefWith(ROUTES.payroll, { month, tab: "staff", staff: staff.id })} className="font-semibold text-accent hover:underline">
                          {staff.name}
                        </Link>
                        <span className="block text-xs text-muted">{[position, PAY_TYPE_LABELS[amounts.payType]].filter(Boolean).join(" · ")}</span>
                        <span className="mt-1 block sm:hidden">
                          <Tag value={status} />
                        </span>
                      </td>
                      <td className={`${NUMBER_CELL} max-lg:hidden`}>{formatRupiah(amounts.base)}</td>
                      <td className={`${NUMBER_CELL} max-lg:hidden`}>{formatRupiah(amounts.extra)}</td>
                      <td className={`${NUMBER_CELL} max-lg:hidden`}>{formatRupiah(amounts.deductions)}</td>
                      <td className={`${NUMBER_CELL} font-bold ${amounts.net < 0 ? "text-danger" : ""}`}>{formatRupiah(amounts.net)}</td>
                      <td className={`${NUMBER_CELL} max-sm:hidden`}>
                        <Tag value={status} />
                      </td>
                      <td className={NUMBER_CELL}>
                        <StaffDialog staff={staff} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <InactiveList title="Karyawan nonaktif" people={inactive} action={(staff) => <StaffDialog staff={staff} />} />
    </>
  );
}
