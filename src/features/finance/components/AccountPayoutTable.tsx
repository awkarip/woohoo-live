import { NUMBER_CELL } from "@/components/styles";
import type { AccountPayout } from "@/domain/payout";
import { formatRupiah } from "@/lib/format";

const moneyOrDash = (value: number) => (Math.round(value) === 0 ? <span className="text-muted">-</span> : formatRupiah(value));

function AccountName({ row }: { row: AccountPayout }) {
  if (row.accountId === null) return <span className="text-warn">Akun belum dipilih</span>;
  return (
    <>
      <span className="break-all">@{row.username || "tidak dikenal"}</span>
      <span className="ml-1.5 text-xs whitespace-nowrap text-muted max-sm:block max-sm:ml-0">{row.hosts > 0 ? `${row.hosts} host` : "Tidak ada live"}</span>
    </>
  );
}

export function AccountPayoutTable({ rows }: { rows: AccountPayout[] }) {
  if (rows.length === 0) return <p className="py-4 text-center text-muted">Belum ada live atau penarikan untuk bulan ini.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full tabular-nums">
        <thead className="border-b border-line text-xs text-muted">
          <tr>
            <th className="px-1 py-2 text-left sm:px-2">Akun</th>
            <th className={NUMBER_CELL}>Perkiraan</th>
            <th className={NUMBER_CELL}>Ditarik</th>
            <th className={`${NUMBER_CELL} max-sm:hidden`}>Potongan</th>
            <th className={NUMBER_CELL}>Diterima</th>
            <th className={`${NUMBER_CELL} max-sm:hidden`}>Belum ditarik</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.accountId ?? "none"}>
              <td className="px-1 py-2 sm:px-2">
                <AccountName row={row} />
              </td>
              <td className={NUMBER_CELL}>{row.estimated === null ? "Kurs kosong" : formatRupiah(row.estimated)}</td>
              <td className={NUMBER_CELL}>{moneyOrDash(row.withdrawn)}</td>
              <td className={`${NUMBER_CELL} max-sm:hidden`}>{moneyOrDash(row.withdrawn - row.paid)}</td>
              <td className={NUMBER_CELL}>{moneyOrDash(row.paid)}</td>
              <td className={`${NUMBER_CELL} max-sm:hidden`}>{row.difference === null ? "-" : moneyOrDash(-row.difference)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
