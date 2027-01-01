import Link from "next/link";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { SelectParam } from "@/components/SelectParam";
import * as queries from "@/data/queries";
import { requireAccess } from "@/data/viewer";
import { groupChanges } from "@/domain/change-log";
import { pageTitle } from "@/lib/navigation";
import { ROUTES } from "@/lib/routes";
import { hrefWith, readOption, type RawParams } from "@/lib/search-params";
import { isDemoMode } from "@/lib/supabase/env";
import { ChangeList } from "./components/ChangeList";
import { CHANGE_MENUS, describeChanges } from "./lib/describe-change";

/** Baris log per halaman. Setelah dikelompokkan jumlahnya jauh lebih sedikit. */
const LIMIT = 100;
const MENU_VALUES = CHANGE_MENUS.map((m) => m.value);

export async function HistoryPage({ params }: { params: RawParams }) {
  const viewer = await requireAccess("finance");
  const menu = readOption(params, "menu", MENU_VALUES, "all");
  const cursor = Number(params.before);
  const before = Number.isSafeInteger(cursor) && cursor > 0 ? cursor : null;
  const tables = CHANGE_MENUS.find((m) => m.value === menu)?.tables ?? [];
  const [rows, logins, hosts, staff, accounts, categories, wallets, creators, agents, investors] = await Promise.all([
    queries.listChanges(viewer, { tables, before, limit: LIMIT }),
    queries.listLogins(viewer),
    queries.listHosts(viewer),
    queries.listStaff(viewer),
    queries.listAccounts(viewer),
    queries.listCashCategories(viewer),
    queries.listWallets(viewer),
    queries.listCreators(viewer),
    queries.listAgents(viewer),
    queries.listInvestors(viewer),
  ]);
  const names = new Map([...hosts, ...staff, ...categories, ...wallets, ...creators, ...agents, ...investors].map((item) => [item.id, item.name]));
  for (const { id, username } of accounts) names.set(id, `@${username}`);
  const entries = describeChanges(groupChanges(rows), names);
  const last = rows.at(-1);
  const linkTo = (extra: Record<string, string | number>) => hrefWith(ROUTES.settingsHistory, { ...(menu === "all" ? {} : { menu }), ...extra });

  return (
    <>
      <PageHeader {...pageTitle("settings", "history")}>
        <SelectParam label="Bagian" param="menu" value={menu} options={CHANGE_MENUS.map(({ value, label }) => ({ value, label }))} clears={["before"]} />
      </PageHeader>
      <PageBody>
        <p className="text-muted">
          Siapa mengubah apa, dan kapan. Tercatat otomatis dan tidak bisa dihapus.
          {isDemoMode() && " Di mode ini riwayatnya hilang saat server dimatikan."}
        </p>
        {entries.length === 0 ? (
          <EmptyState title={before ? "Tidak ada perubahan yang lebih lama." : "Belum ada perubahan."} />
        ) : (
          <Card>
            <ChangeList entries={entries} actors={new Map([[viewer.userId, viewer.name], ...logins.map((l) => [l.id, l.name] as const)])} />
          </Card>
        )}
        <nav aria-label="Halaman riwayat" className="flex justify-end gap-4 font-semibold text-accent">
          {before && <Link href={linkTo({})}>Ke terbaru</Link>}
          {last && rows.length === LIMIT && <Link href={linkTo({ before: last.id })}>Lebih lama</Link>}
        </nav>
      </PageBody>
    </>
  );
}
