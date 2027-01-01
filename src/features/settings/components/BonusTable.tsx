import { DENSE_NUMBER_CELL } from "@/components/styles";
import type { BonusRules } from "@/domain/creator";
import { formatNumber, formatRupiah } from "@/lib/format";

export function BonusTable({ rules: { tiers, rows } }: { rules: BonusRules }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full tabular-nums">
        <thead className="border-b border-line text-xs text-muted">
          <tr>
            <th className="px-1 py-2 text-left align-bottom sm:px-2">Berlian mulai</th>
            {tiers.map((tier, i) => (
              <th key={i} className={DENSE_NUMBER_CELL}>
                Tier {i + 1}
                <span className="block font-normal">{tier.days} hari</span>
                <span className="block font-normal">{tier.hours} jam</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.diamonds}>
              <td className="px-1 py-1.5 sm:px-2">{formatNumber(row.diamonds)}</td>
              {row.pay.map((pay, i) => (
                <td key={i} className={DENSE_NUMBER_CELL}>
                  {formatRupiah(pay)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
