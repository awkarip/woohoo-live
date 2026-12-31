import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import * as queries from "@/data/queries";
import { getViewer } from "@/data/viewer";
import { ROUTES } from "@/lib/routes";
import { hrefWith, readOption, type RawParams } from "@/lib/search-params";
import { RosterDialog } from "./components/RosterDialog";
import { RosterTable, type RosterRow, type RosterSortKey } from "./components/RosterTable";

const compare = (a: RosterRow, b: RosterRow, key: RosterSortKey) =>
  a[key].localeCompare(b[key], "id", { numeric: true });

export async function RosterPage({ params }: { params: RawParams }) {
  const view = readOption(params, "view", ["hosts", "accounts"], "hosts");
  const sort = readOption(params, "sort", ["name", "type", "status"], "name");
  const direction = readOption(params, "dir", ["asc", "desc"], "asc");
  const viewer = await getViewer();
  const [hosts, accounts] = await Promise.all([queries.listHosts(viewer), queries.listAccounts(viewer)]);

  const source: RosterRow[] =
    view === "hosts" ? hosts : accounts.map((a) => ({ ...a, name: a.username, type: "" }));
  const sign = direction === "asc" ? 1 : -1;
  const rows = [...source].sort((a, b) => sign * compare(a, b, sort) || compare(a, b, "name"));

  const kind = view === "hosts" ? "host" : "account";

  return (
    <>
      <PageHeader title="Host & Akun">
        <SegmentedLinks
          label="Jenis daftar"
          active={view}
          items={[
            { value: "hosts", label: `Host (${hosts.length})`, href: hrefWith(ROUTES.roster, { view: "hosts" }) },
            { value: "accounts", label: `Akun (${accounts.length})`, href: hrefWith(ROUTES.roster, { view: "accounts" }) },
          ]}
        />
        <RosterDialog key={kind} kind={kind} />
      </PageHeader>
      <PageBody>
        {rows.length === 0 ? (
          <EmptyState title={view === "hosts" ? "Belum ada host." : "Belum ada akun."} />
        ) : (
          <Card>
            <RosterTable
              rows={rows}
              kind={kind}
              sort={sort}
              direction={direction}
              hrefFor={(key, dir) => hrefWith(ROUTES.roster, { view, sort: key, dir })}
            />
          </Card>
        )}
      </PageBody>
    </>
  );
}
