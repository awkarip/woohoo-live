import { BonusRulesDialog } from "@/components/BonusRulesDialog";
import { EmptyState } from "@/components/EmptyState";
import { PageBody } from "@/components/PageHeader";
import { loadPartners } from "@/data/load-partners";
import type { Viewer } from "@/data/viewer";
import type { RawParams } from "@/lib/search-params";
import { AgentList } from "./components/AgentList";
import { CreatorList } from "./components/CreatorList";
import { ListHeader, SlipPage } from "./components/PayrollShell";
import { AgentSlipDialog, CreatorSlipDialog } from "./components/PartnerSlipDialog";
import { SourceCard } from "./components/SourceCard";
import { loadOwnAccounts } from "./lib/load-own-accounts";
import { agentSlip, creatorSlip } from "./lib/partner-slip";

interface PartnerPayrollProps {
  viewer: Viewer;
  month: string;
  personId: RawParams[string];
}

export async function CreatorPayroll({ viewer, month, personId }: PartnerPayrollProps) {
  const [data, own] = await Promise.all([loadPartners(viewer, month), loadOwnAccounts(viewer, month)]);
  const { rules, allCreators, allAgents, creators, agents } = data;
  const selected = creators.find((r) => r.creator.id === personId);
  if (selected) {
    const dialog = <CreatorSlipDialog row={selected} month={month} />;
    return <SlipPage viewer={viewer} month={month} slip={creatorSlip(selected, rules)} inputDialog={dialog} />;
  }
  return (
    <>
      <ListHeader tab="creator" month={month}>
        {rules && <BonusRulesDialog rules={rules} />}
      </ListHeader>
      <PageBody>
        {!rules && (
          <EmptyState title="Isi aturan bonus dulu, supaya bonus host luar bisa dihitung.">
            <BonusRulesDialog rules={null} />
          </EmptyState>
        )}
        <SourceCard own={own} creators={creators} agents={agents} />
        <CreatorList rows={creators} inactive={allCreators.filter((c) => !creators.some((r) => r.creator.id === c.id))} agents={allAgents} month={month} />
      </PageBody>
    </>
  );
}

export async function AgentPayroll({ viewer, month, personId }: PartnerPayrollProps) {
  const { allAgents, agents } = await loadPartners(viewer, month);
  const selected = agents.find((r) => r.agent.id === personId);
  if (selected) {
    const dialog = selected.paid ? null : <AgentSlipDialog row={selected} month={month} />;
    return <SlipPage viewer={viewer} month={month} slip={agentSlip(selected)} inputDialog={dialog} />;
  }
  return (
    <>
      <ListHeader tab="agent" month={month} />
      <PageBody>
        <AgentList rows={agents} inactive={allAgents.filter((a) => !agents.some((r) => r.agent.id === a.id))} agents={allAgents} month={month} />
      </PageBody>
    </>
  );
}
