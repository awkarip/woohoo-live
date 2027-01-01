import { BonusRulesDialog } from "@/components/BonusRulesDialog";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { RulesDialog } from "@/components/RulesDialog";
import * as queries from "@/data/queries";
import { requireAccess } from "@/data/viewer";
import { RULE_GROUPS } from "@/domain/payroll-rules";
import { pageTitle } from "@/lib/navigation";
import { BonusTable } from "./components/BonusTable";
import { describeRules } from "./lib/describe-rules";

export async function RulesPage() {
  const viewer = await requireAccess("finance");
  const [rules, bonus] = await Promise.all([queries.getPayrollRules(viewer), queries.getBonusRules(viewer)]);
  const lines = rules && describeRules(rules);
  return (
    <>
      <PageHeader {...pageTitle("settings", "rules")} />
      <PageBody>
        {lines ? (
          <>
            <p className="text-muted">Dipakai untuk menghitung gaji host. Perubahan berlaku untuk semua slip yang belum dibayar, termasuk bulan lama.</p>
            <div className="grid items-start gap-5 lg:grid-cols-3">
              {RULE_GROUPS.map(({ key, title }) => (
                <Card key={key} title={title} action={<RulesDialog rules={rules} group={key} />}>
                  <dl className="divide-y divide-line">
                    {lines[key].map(({ when, pay }) => (
                      <div key={when} className="flex items-baseline justify-between gap-3 py-2">
                        <dt>{when}</dt>
                        <dd className="font-bold whitespace-nowrap tabular-nums">{pay}</dd>
                      </div>
                    ))}
                  </dl>
                </Card>
              ))}
            </div>
          </>
        ) : (
          <EmptyState title="Isi aturan gaji dulu, supaya gaji host bisa dihitung.">
            <RulesDialog rules={null} />
          </EmptyState>
        )}
        {bonus ? (
          <Card title="Bonus host luar" subtitle="Berlian, hari, dan jam live harus terpenuhi semuanya." action={<BonusRulesDialog rules={bonus} />}>
            <BonusTable rules={bonus} />
          </Card>
        ) : (
          <EmptyState title="Isi aturan bonus dulu, supaya bonus host luar bisa dihitung.">
            <BonusRulesDialog rules={null} />
          </EmptyState>
        )}
      </PageBody>
    </>
  );
}
