import Link from "next/link";
import { Card } from "@/components/Card";
import { KpiGrid } from "@/components/KpiGrid";
import { NUMBER_CELL } from "@/components/styles";
import { Tag } from "@/components/Tag";
import { bonusProblem, diamondsPerHour, type Agent, type Creator, type CreatorRow } from "@/domain/creator";
import { formatMinutes, formatNumber, formatPercent, formatRupiah } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";
import { InactiveList } from "./InactiveList";
import { CreatorDialog } from "./PartnerDialog";
import { CreatorSlipDialog } from "./PartnerSlipDialog";

function statusOf(row: CreatorRow): string {
  if (row.paid) return "DIBAYAR";
  if (!row.isFilled) return "BELUM DIISI";
  return bonusProblem(row) ? "BELUM TARGET" : "SIAP DIBAYAR";
}

/** Berlian per jam, dibanding bulan lalu. */
function PerHour({ row }: { row: CreatorRow }) {
  const now = diamondsPerHour(row.input);
  const before = row.previous && diamondsPerHour(row.previous);
  if (now === null) return "-";
  const change = before ? ((now - before) / before) * 100 : null;
  return (
    <>
      {formatNumber(now)}
      {change !== null && (
        <span className={`block text-xs ${change < 0 ? "text-danger" : "text-good"}`}>
          {change < 0 ? "Turun" : "Naik"} {formatPercent(Math.abs(change))}
        </span>
      )}
    </>
  );
}

export function CreatorList({ rows, inactive, agents, month }: { rows: CreatorRow[]; inactive: Creator[]; agents: Agent[]; month: string }) {
  const sum = (list: CreatorRow[]) => list.reduce((total, r) => total + r.bonus.net, 0);
  const reached = rows.filter((r) => r.bonus.net > 0);
  const unpaid = reached.filter((r) => !r.paid);
  return (
    <>
      <KpiGrid
        cards={[
          { title: "Total Berlian", value: formatNumber(rows.reduce((total, r) => total + r.input.diamonds, 0)), note: `${rows.length} host luar` },
          { title: "Total bonus", value: formatRupiah(sum(reached)), note: `${reached.length} host mencapai target` },
          { title: "Belum dibayar", value: formatRupiah(sum(unpaid)), note: `${unpaid.length} host` },
        ]}
      />
      <Card title="Daftar host luar" subtitle="Klik nama untuk membuka slip dan membayar bonusnya." action={<CreatorDialog agents={agents} />}>
        {rows.length === 0 && <p className="py-4 text-center text-muted">Belum ada host luar.</p>}
        {rows.length > 0 && (
          <div className="relative overflow-x-auto">
            <table className="w-full tabular-nums">
              <thead className="border-b border-line text-xs text-muted">
                <tr>
                  <th className="px-1 py-2 text-left sm:px-2">Host</th>
                  <th className={`${NUMBER_CELL} max-sm:hidden`}>Berlian</th>
                  <th className={`${NUMBER_CELL} max-lg:hidden`}>Hari dan jam</th>
                  <th className={`${NUMBER_CELL} max-lg:hidden`}>Berlian per jam</th>
                  <th className={NUMBER_CELL}>Bonus</th>
                  <th className={NUMBER_CELL}>
                    <span className="sr-only">Ubah</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((row) => {
                  const { creator, agentName, input, bonus } = row;
                  return (
                    <tr key={creator.id}>
                      <td className="px-1 py-2 sm:px-2">
                        <Link href={hrefWith(ROUTES.payroll, { month, tab: "creator", creator: creator.id })} className="font-semibold text-accent hover:underline">
                          {creator.name}
                        </Link>
                        <span className="block text-xs text-muted">{[`@${creator.username}`, agentName].filter(Boolean).join(" · ")}</span>
                        <span className="mt-1 block">
                          <Tag value={statusOf(row)} />
                        </span>
                      </td>
                      <td className={`${NUMBER_CELL} max-sm:hidden`}>{formatNumber(input.diamonds)}</td>
                      <td className={`${NUMBER_CELL} max-lg:hidden`}>
                        {input.days} hari
                        <span className="block text-xs text-muted">{formatMinutes(input.liveMin)} jam</span>
                      </td>
                      <td className={`${NUMBER_CELL} max-lg:hidden`}>
                        <PerHour row={row} />
                      </td>
                      <td className={`${NUMBER_CELL} font-bold`}>
                        {formatRupiah(bonus.net)}
                        {bonus.net > 0 && <span className="block text-xs font-normal text-muted">Tier {bonus.tier}</span>}
                      </td>
                      <td className={NUMBER_CELL}>
                        <span className="flex flex-col items-end">
                          <CreatorSlipDialog row={row} month={month} />
                          <CreatorDialog creator={creator} agents={agents} />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <InactiveList title="Host luar nonaktif" people={inactive} action={(creator) => <CreatorDialog creator={creator} agents={agents} />} />
    </>
  );
}
