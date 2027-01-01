import { DENSE_NUMBER_CELL } from "@/components/styles";
import type { BackstageRow } from "@/domain/backstage";
import { formatDuration, formatNumber, formatRupiah } from "@/lib/format";

export function BackstageTable({ rows }: { rows: BackstageRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full tabular-nums">
        <thead className="border-b border-line text-xs text-muted">
          <tr>
            <th className="px-1 py-2 text-left sm:px-2">Akun</th>
            <th className={DENSE_NUMBER_CELL}>Berlian Backstage</th>
            <th className={DENSE_NUMBER_CELL}>Koin Input Live</th>
            <th className={`${DENSE_NUMBER_CELL} max-lg:hidden`}>Durasi</th>
            <th className={`${DENSE_NUMBER_CELL} max-lg:hidden`}>Hari</th>
            <th className={`${DENSE_NUMBER_CELL} max-sm:hidden`}>Sudah ditarik</th>
            <th className={`${DENSE_NUMBER_CELL} max-sm:hidden`}>Belum ditarik</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(({ username, result, coins, withdrawn, remaining }) => (
            <tr key={username}>
              <td className="px-1 py-1.5 font-medium break-all sm:px-2">@{username}</td>
              <td className={DENSE_NUMBER_CELL}>{result ? formatNumber(result.diamonds) : <span className="text-warn">Tidak ada</span>}</td>
              <td className={DENSE_NUMBER_CELL}>{formatNumber(coins)}</td>
              <td className={`${DENSE_NUMBER_CELL} max-lg:hidden`}>{result?.liveMin == null ? "-" : formatDuration(result.liveMin)}</td>
              <td className={`${DENSE_NUMBER_CELL} max-lg:hidden`}>{result?.days ?? "-"}</td>
              <td className={`${DENSE_NUMBER_CELL} max-sm:hidden`}>{formatRupiah(withdrawn)}</td>
              <td className={`${DENSE_NUMBER_CELL} max-sm:hidden`}>{remaining === null ? "Kurs kosong" : formatRupiah(remaining)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
