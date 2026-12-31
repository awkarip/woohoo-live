import { Card } from "@/components/Card";
import { DateParamInput } from "@/components/DateParamInput";
import { DownloadLink } from "@/components/DownloadLink";
import { EmptyState } from "@/components/EmptyState";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import * as queries from "@/data/queries";
import { getViewer } from "@/data/viewer";
import { buildRecap, sortRecap, type RecapSortKey, type RecapView } from "@/domain/recap";
import { formatDate } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith, readMonth, readOption, type RawParams } from "@/lib/search-params";
import { RecapTable } from "./components/RecapTable";

const VIEWS: { value: RecapView; label: string }[] = [
  { value: "host", label: "Per host" },
  { value: "account", label: "Per akun" },
  { value: "day", label: "Per hari" },
];
const SORT_KEYS: RecapSortKey[] = [
  "key",
  "present",
  "absent",
  "lateMin",
  "durationMin",
  "coins",
  "coinsPerHour",
  "usd",
];

export async function RecapPage({ params }: { params: RawParams }) {
  const viewer = await getViewer();
  const month = readMonth(params, await queries.getLatestMonth(viewer));
  const view = readOption(params, "view", ["host", "account", "day"], "host");
  const sort = readOption(params, "sort", SORT_KEYS, view === "day" ? "key" : "coins");
  const direction = readOption(params, "dir", ["asc", "desc"], sort === "key" ? "asc" : "desc");

  const [sessions, hosts, accounts, rate] = await Promise.all([
    queries.listSessionsByMonth(viewer, month),
    queries.listHosts(viewer),
    queries.listAccounts(viewer),
    queries.getRate(viewer, month),
  ]);
  const hostNames = new Map(hosts.map((h) => [h.id, h.name]));
  const usernames = new Map(accounts.map((a) => [a.id, a.username]));
  const label = (key: string) => {
    if (view === "day") return formatDate(key);
    return view === "host" ? (hostNames.get(key) ?? "Tidak dikenal") : (usernames.get(key) ?? "Tanpa akun");
  };
  // Tanggal diurutkan dari bentuk yyyy-mm-dd, bukan dari teks yang tampil.
  const rows = sortRecap(buildRecap(sessions, view), sort, direction, view === "day" ? (key) => key : label);

  return (
    <>
      <PageHeader title="Rekap Live">
        <SegmentedLinks
          label="Jenis rekap"
          active={view}
          items={VIEWS.map((v) => ({ ...v, href: hrefWith(ROUTES.recap, { view: v.value, month }) }))}
        />
        <DateParamInput kind="month" value={month} />
        <DownloadLink href={hrefWith(ROUTES.recapExport, { month })} />
      </PageHeader>
      <PageBody>
        {rows.length === 0 ? (
          <EmptyState title="Belum ada data di bulan ini." />
        ) : (
          <Card>
            <RecapTable
              rows={rows}
              view={view}
              label={label}
              rate={rate}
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
