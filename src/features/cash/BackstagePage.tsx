import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/Card";
import { DateParamInput } from "@/components/DateParamInput";
import { PageBody, PageHeader } from "@/components/PageHeader";
import * as queries from "@/data/queries";
import { getViewer } from "@/data/viewer";
import { buildBackstageRows, groupBackstage } from "@/domain/backstage";
import { canSeeFinance, rateForMonth } from "@/domain/finance";
import { buildAccountPayouts, splitPayouts } from "@/domain/payout";
import { formatMonth, formatNumber } from "@/lib/format";
import { pageTitle } from "@/lib/navigation";
import { ROUTES } from "@/lib/routes";
import { hrefWith, readMonth, type RawParams } from "@/lib/search-params";
import { BackstageImport } from "./components/BackstageImport";
import { BackstageTable } from "./components/BackstageTable";

/** Impor ekspor Backstage, lalu pembandingnya dengan catatan sendiri. */
export async function BackstagePage({ params }: { params: RawParams }) {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) notFound();
  const month = readMonth(params, await queries.getLatestMonth(viewer));
  const [results, accounts, creators, sessions, payouts, rates] = await Promise.all([
    queries.listBackstage(viewer, month),
    queries.listAccounts(viewer),
    queries.listCreators(viewer),
    queries.listSessionsByMonth(viewer, month),
    queries.listPayouts(viewer, month),
    queries.listRates(viewer),
  ]);
  const rate = rateForMonth(Object.fromEntries(rates.map((r) => [r.month, r.rate])), month);
  const groups = groupBackstage(results, accounts, creators);
  const rows = buildBackstageRows(groups.accounts, sessions, buildAccountPayouts(sessions, splitPayouts(payouts).gifts, accounts, rate), accounts);

  return (
    <>
      <PageHeader {...pageTitle("cash", "backstage")}>
        <DateParamInput kind="month" value={month} />
      </PageHeader>
      <PageBody>
        <BackstageImport key={month} month={month} accounts={accounts} creators={creators} />
        {results.length === 0 ? (
          <p className="rounded-xl border border-line bg-card py-10 text-center text-muted">Belum ada data Backstage untuk {formatMonth(month)}.</p>
        ) : (
          <>
            <Card title={`Akun agensi (${groups.accounts.length})`} subtitle="Hari di Backstage berganti jam 07.00 WIB, jadi angkanya bisa sedikit beda dari Input Live.">
              <BackstageTable rows={rows} />
            </Card>
            <div className="grid items-start gap-5 lg:grid-cols-2">
              <Card title={`Host luar (${groups.creators.length})`} subtitle="Hasilnya dipakai untuk menghitung bonus.">
                <ResultList results={groups.creators} />
                <Link href={hrefWith(ROUTES.payroll, { tab: "creator", month })} className="mt-2 inline-block font-semibold text-accent">Lihat bonusnya</Link>
              </Card>
              <Card title={`Belum dikenal (${groups.unknown.length})`} subtitle="Setelah ditambahkan ke daftar, langsung pindah ke kelompoknya.">
                <ResultList results={groups.unknown} />
                <Link href={hrefWith(ROUTES.roster, { view: "accounts" })} className="mt-2 inline-block font-semibold text-accent">Tambah akun agensi</Link>
              </Card>
            </div>
          </>
        )}
      </PageBody>
    </>
  );
}

function ResultList({ results }: { results: { username: string; diamonds: number }[] }) {
  if (results.length === 0) return <p className="py-2 text-muted">Tidak ada.</p>;
  return (
    <ul className="divide-y divide-line">
      {results.map((r) => (
        <li key={r.username} className="flex justify-between gap-3 py-1.5">
          <span className="min-w-0 break-all">@{r.username}</span>
          <span className="whitespace-nowrap tabular-nums">{formatNumber(r.diamonds)} berlian</span>
        </li>
      ))}
    </ul>
  );
}
