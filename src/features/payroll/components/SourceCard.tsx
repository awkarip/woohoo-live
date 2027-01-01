import { Card } from "@/components/Card";
import { NUMBER_CELL } from "@/components/styles";
import type { AgentRow, CreatorRow } from "@/domain/creator";
import { splitCommission } from "@/domain/payout";
import { COMMISSION_PROBLEMS, formatRupiah } from "@/lib/format";
import type { OwnAccounts } from "../lib/load-own-accounts";

/** Uang yang sudah cair dari akun agensi dan host luar, supaya kelihatan mana yang lebih menguntungkan. */
export function SourceCard({ own, creators, agents }: { own: OwnAccounts; creators: CreatorRow[]; agents: AgentRow[] }) {
  const commission = splitCommission(own.commission, creators.map((r) => r.input.commission));
  const paid = creators.reduce((sum, r) => sum + r.bonus.net, 0) + agents.reduce((sum, r) => sum + (r.paid?.net ?? r.input.amount), 0);
  const estimate = own.revenue === null ? "" : ` Perkiraan pendapatan koin dari live ${formatRupiah(own.revenue)}.`;
  const lines = [
    {
      label: "Akun agensi",
      note: `Gift ${formatRupiah(own.gifts)} + komisi ${formatRupiah(commission.own)}, dikurangi gaji host.${estimate}`,
      income: own.gifts + commission.own,
      cost: own.pay,
    },
    { label: "Host luar", note: "Komisi, dikurangi bonus dan bayaran agen.", income: commission.outside, cost: paid },
  ];
  return (
    <Card title="Pendapatan per sumber" subtitle="Uang TikTok yang sudah cair untuk bulan ini. Belum dikurangi biaya lain.">
      {commission.problem && <p className="pb-2 text-[13px] text-warn">{COMMISSION_PROBLEMS[commission.problem]}</p>}
      <div className="relative overflow-x-auto">
        <table className="w-full tabular-nums">
          <thead className="border-b border-line text-xs text-muted">
            <tr>
              <th className="px-1 py-2 text-left sm:px-2">Sumber</th>
              <th className={`${NUMBER_CELL} max-sm:hidden`}>Sudah cair</th>
              <th className={`${NUMBER_CELL} max-sm:hidden`}>Biaya</th>
              <th className={NUMBER_CELL}>Sisa</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {lines.map(({ label, note, income, cost }) => (
              <tr key={label}>
                <td className="px-1 py-2 sm:px-2">
                  <b>{label}</b>
                  <span className="block text-xs text-muted">{note}</span>
                </td>
                <td className={`${NUMBER_CELL} max-sm:hidden`}>{formatRupiah(income)}</td>
                <td className={`${NUMBER_CELL} max-sm:hidden`}>{formatRupiah(cost)}</td>
                <td className={`${NUMBER_CELL} font-bold`}>{formatRupiah(income - cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
