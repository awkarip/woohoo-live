import type { Metadata } from "next";
import { DateParamInput } from "@/components/DateParamInput";
import { EmptyState } from "@/components/EmptyState";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import * as queries from "@/data/queries";
import { getViewer } from "@/data/viewer";
import { canSeeFinance } from "@/domain/finance";
import { buildOverview } from "@/domain/overview";
import { buildRecap } from "@/domain/recap";
import { hrefWith, readMonth, readOption } from "@/lib/search-params";
import { IncompleteList } from "./_components/IncompleteList";
import { KpiCards } from "./_components/KpiCards";
import { TopList } from "./_components/TopList";
import { TrendCard } from "./_components/TrendCard";

export const metadata: Metadata = { title: "Beranda" };

export default async function OverviewPage({ searchParams }: PageProps<"/overview">) {
  const params = await searchParams;
  const viewer = await getViewer();
  const month = readMonth(params, await queries.getLatestMonth(viewer));
  const range = readOption(params, "range", ["month", "7"], "month");
  const chart = readOption(params, "chart", ["coins", "money"], "coins");

  const [sessions, cash, hosts, accounts, rate, openingBalance] = await Promise.all([
    queries.listSessionsByMonth(viewer, month),
    queries.listCashByMonth(viewer, month),
    queries.listHosts(viewer),
    queries.listAccounts(viewer),
    queries.getRate(viewer, month),
    queries.getOpeningBalance(viewer, month),
  ]);
  const showFinance = canSeeFinance(viewer.role);
  const overview = buildOverview({ month, lastSevenDays: range === "7", sessions, cash, rate, openingBalance });
  const hostNames = new Map(hosts.map((h) => [h.id, h.name]));
  const usernames = new Map(accounts.map((a) => [a.id, a.username]));
  const hostName = (id: string) => hostNames.get(id) ?? "Tidak dikenal";
  const href = (changes: Record<string, string>) => hrefWith("/overview", { month, range, chart, ...changes });

  return (
    <>
      <PageHeader title="Beranda">
        <SegmentedLinks
          label="Periode"
          active={range}
          items={[
            { value: "7", label: "7 hari terakhir", href: href({ range: "7" }) },
            { value: "month", label: "Sebulan", href: href({ range: "month" }) },
          ]}
        />
        <DateParamInput kind="month" value={month} />
      </PageHeader>
      <PageBody>
        {overview.incomplete.length > 0 && (
          <p className="rounded-xl border border-[#f6e3b4] bg-warn-soft px-4 py-3 text-warn">
            Ada <b>{overview.incomplete.length} data live</b> bulan ini yang belum lengkap.{" "}
            <a href="#incomplete" className="font-semibold underline">
              Lihat daftarnya
            </a>
          </p>
        )}
        <KpiCards overview={overview} rate={rate} showFinance={showFinance} />
        {overview.sessions.length === 0 ? (
          <EmptyState title="Belum ada data live di periode ini." />
        ) : (
          <>
            <TrendCard
              overview={overview}
              chart={chart}
              showFinance={showFinance}
              month={month}
              hrefFor={(value) => href({ chart: value })}
            />
            <div className="grid gap-5 lg:grid-cols-2">
              <TopList
                title="Akun teratas"
                href={hrefWith("/recap", { view: "account", month })}
                rows={buildRecap(overview.sessions, "account")}
                label={(key) => usernames.get(key) ?? "Tanpa akun"}
              />
              <TopList
                title="Host teratas"
                href={hrefWith("/recap", { view: "host", month })}
                rows={buildRecap(overview.sessions, "host")}
                label={hostName}
              />
            </div>
          </>
        )}
        {overview.incomplete.length > 0 && <IncompleteList items={overview.incomplete} hostName={hostName} />}
      </PageBody>
    </>
  );
}
