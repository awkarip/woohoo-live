import Link from "next/link";
import { Card } from "@/components/Card";
import { Tag } from "@/components/Tag";
import { agentProblem, type Agent, type AgentRow } from "@/domain/creator";
import { formatNumber, formatRupiah } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";
import { InactiveList } from "./InactiveList";
import { AgentDialog } from "./PartnerDialog";
import { AgentSlipDialog } from "./PartnerSlipDialog";

export function AgentList({ rows, inactive, agents, month }: { rows: AgentRow[]; inactive: Agent[]; agents: Agent[]; month: string }) {
  return (
    <>
      <Card
        title="Daftar sub agent"
        subtitle="Bayarannya diisi sendiri tiap bulan, karena rumusnya belum ditentukan."
        action={<AgentDialog agents={agents} />}
      >
        {rows.length === 0 && <p className="py-4 text-center text-muted">Belum ada sub agent.</p>}
        <ul className="divide-y divide-line">
          {rows.map((row) => {
            const { agent, parentName, creators, diamonds, commission, bonus, input, paid } = row;
            return (
              <li key={agent.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                <span className="min-w-0 flex-1 basis-60">
                  <span className="flex flex-wrap items-center gap-2">
                    <Link href={hrefWith(ROUTES.payroll, { month, tab: "agent", agent: agent.id })} className="font-semibold text-accent hover:underline">
                      {agent.name}
                    </Link>
                    <Tag value={paid ? "DIBAYAR" : agentProblem(row) ? "BELUM DIISI" : "SIAP DIBAYAR"} />
                  </span>
                  <span className="block text-xs text-muted">
                    {[agent.code, parentName && `Dibina ${parentName}`, `${creators} host`, `${formatNumber(diamonds)} Berlian`].filter(Boolean).join(" · ")}
                  </span>
                  <span className="block text-xs text-muted">
                    Komisi {formatRupiah(commission)}, bonus host {formatRupiah(bonus)}
                  </span>
                </span>
                <b className="tabular-nums">{formatRupiah(paid?.net ?? input.amount)}</b>
                <span className="flex gap-2">
                  {!paid && <AgentSlipDialog row={row} month={month} />}
                  <AgentDialog agent={agent} agents={agents} />
                </span>
              </li>
            );
          })}
        </ul>
      </Card>
      <InactiveList title="Sub agent nonaktif" people={inactive} action={(agent) => <AgentDialog agent={agent} agents={agents} />} />
    </>
  );
}
