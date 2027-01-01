import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { Pagination } from "@/components/Pagination";
import type { LiveSession } from "@/domain/types";
import { groupViolations, listViolations, violationTotals } from "@/domain/violation";
import { formatNumber, formatUsd } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith, readPage, type RawParams } from "@/lib/search-params";
import { ViolationSummary } from "./ViolationSummary";
import { ViolationTable } from "./ViolationTable";

const PAGE_SIZE = 25;

interface ViolationTabProps {
  sessions: LiveSession[];
  month: string;
  params: RawParams;
  hostLabel: (key: string) => string;
  accountLabel: (key: string) => string;
}

export function ViolationTab({ sessions, month, params, hostLabel, accountLabel }: ViolationTabProps) {
  const rows = listViolations(sessions);
  if (rows.length === 0) return <EmptyState title="Tidak ada pelanggaran di bulan ini." />;

  const totals = violationTotals(rows);
  const pageCount = Math.ceil(rows.length / PAGE_SIZE);
  const page = readPage(params, pageCount);
  return (
    <>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <ViolationSummary title="Per host" groups={groupViolations(rows, "host")} label={hostLabel} />
        <ViolationSummary title="Per akun" groups={groupViolations(rows, "account")} label={accountLabel} />
      </div>
      <Card
        title="Daftar pelanggaran"
        subtitle={`${formatNumber(totals.lives)} live kena ${formatNumber(totals.times)} kali, USD berkurang sekitar ${formatUsd(totals.lostUsd)}. Dibandingkan dengan USD normal, yaitu 40% dari nilai koin.`}
      >
        <ViolationTable rows={rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)} hostLabel={hostLabel} accountLabel={accountLabel} />
        <Pagination page={page} pageCount={pageCount} hrefFor={(next) => hrefWith(ROUTES.recap, { view: "violation", month, page: next })} />
      </Card>
    </>
  );
}
