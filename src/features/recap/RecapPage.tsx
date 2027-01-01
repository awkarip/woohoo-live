import { Card } from "@/components/Card";
import { DateParamInput } from "@/components/DateParamInput";
import { DownloadLink } from "@/components/DownloadLink";
import { EmptyState } from "@/components/EmptyState";
import { PageBody, PageHeader } from "@/components/PageHeader";
import * as queries from "@/data/queries";
import { requireAccess } from "@/data/viewer";
import { shiftMonth } from "@/domain/calendar";
import { addPreviousCoins, buildRecap, sortRecap, type RecapSortKey, type RecapView } from "@/domain/recap";
import { formatDate } from "@/lib/format";
import { pageTitle } from "@/lib/navigation";
import { ROUTES } from "@/lib/routes";
import { hrefWith, readMonth, readOption, type RawParams } from "@/lib/search-params";
import { RecapTable } from "./components/RecapTable";
import { ViolationTab } from "./components/ViolationTab";

const SORT_KEYS: RecapSortKey[] = [
  "key",
  "present",
  "sick",
  "leave",
  "off",
  "absent",
  "lateMin",
  "durationMin",
  "coins",
  "previousCoins",
  "coinsPerHour",
  "usd",
];

export async function RecapPage({ params }: { params: RawParams }) {
  const viewer = await requireAccess("live");
  const month = readMonth(params, await queries.getLatestMonth(viewer));
  const previousMonth = shiftMonth(month, -1);
  const tab = readOption(params, "view", ["host", "account", "day", "violation"], "host");
  const view: RecapView = tab === "violation" ? "host" : tab;
  const sort = readOption(params, "sort", SORT_KEYS, view === "day" ? "key" : "coins");
  const direction = readOption(params, "dir", ["asc", "desc"], sort === "key" ? "asc" : "desc");

  const [sessions, previous, hosts, accounts, rate] = await Promise.all([
    queries.listSessionsByMonth(viewer, month),
    queries.listSessionsByMonth(viewer, previousMonth),
    queries.listHosts(viewer),
    queries.listAccounts(viewer),
    queries.getRate(viewer, month),
  ]);
  const hostNames = new Map(hosts.map((h) => [h.id, h.name]));
  const usernames = new Map(accounts.map((a) => [a.id, a.username]));
  const hostLabel = (key: string) => hostNames.get(key) ?? "Tidak dikenal";
  const accountLabel = (key: string) => usernames.get(key) ?? "Tanpa akun";
  const label = { host: hostLabel, account: accountLabel, day: formatDate }[view];
  // Tanggal diurutkan dari bentuk yyyy-mm-dd, bukan dari teks yang tampil.
  const current = buildRecap(sessions, view);
  const compared = view === "day" || current.length === 0 ? current : addPreviousCoins(current, buildRecap(previous, view));
  const rows = sortRecap(compared, sort, direction, view === "day" ? (key) => key : label);

  return (
    <>
      <PageHeader {...pageTitle("recap", tab)}>
        <DateParamInput kind="month" value={month} />
        <DownloadLink href={hrefWith(ROUTES.recapExport, { month })} />
      </PageHeader>
      <PageBody>
        {tab === "violation" ? (
          <ViolationTab sessions={sessions} month={month} params={params} hostLabel={hostLabel} accountLabel={accountLabel} />
        ) : rows.length === 0 ? (
          <EmptyState title="Belum ada data di bulan ini." />
        ) : (
          <Card>
            <RecapTable
              rows={rows}
              view={view}
              label={label}
              rate={rate}
              previousMonth={previousMonth}
              sort={sort}
              direction={direction}
              hrefFor={(key, dir) => hrefWith(ROUTES.recap, { view, month, sort: key, dir })}
            />
          </Card>
        )}
      </PageBody>
    </>
  );
}
