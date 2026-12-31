import type { Metadata } from "next";
import { Card } from "@/components/Card";
import { DateParamInput } from "@/components/DateParamInput";
import { DownloadLink } from "@/components/DownloadLink";
import { EmptyState } from "@/components/EmptyState";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import * as queries from "@/data/queries";
import { getViewer } from "@/data/viewer";
import { monthOf, todayInJakarta } from "@/domain/calendar";
import { canSeeFinance, netCash } from "@/domain/finance";
import { formatRupiah } from "@/lib/format";
import { hrefWith, readMonth, readOption, readPage } from "@/lib/search-params";
import { CashDialog } from "./_components/CashDialog";
import { CashTable } from "./_components/CashTable";

export const metadata: Metadata = { title: "Kas" };

const PAGE_SIZE = 25;
const TYPES = [
  { value: "all", label: "Semua" },
  { value: "income", label: "Masuk" },
  { value: "expense", label: "Keluar" },
] as const;

export default async function CashPage({ searchParams }: PageProps<"/cash">) {
  const params = await searchParams;
  const viewer = await getViewer();
  const month = readMonth(params, await queries.getLatestMonth(viewer));
  const type = readOption(params, "type", ["all", "income", "expense"], "all");
  const [transactions, categories] = await Promise.all([
    queries.listCashByMonth(viewer, month),
    queries.listCashCategories(viewer),
  ]);

  const filtered = transactions
    .filter((t) => type === "all" || t.type === type)
    .sort((a, b) => b.date.localeCompare(a.date) || b.code.localeCompare(a.code, "id", { numeric: true }));
  const pageCount = Math.ceil(filtered.length / PAGE_SIZE);
  const page = readPage(params, pageCount);
  // Total dihitung dari semua transaksi, bukan hanya halaman yang tampil.
  const net = netCash(filtered);
  const total = type === "all" ? `Selisih ${formatRupiah(net)}` : `Total ${formatRupiah(Math.abs(net))}`;

  const today = todayInJakarta();
  const newDate = month === monthOf(today) ? today : `${month}-01`;

  return (
    <>
      <PageHeader title="Kas">
        <SegmentedLinks
          label="Jenis kas"
          active={type}
          items={TYPES.map((t) => ({ ...t, href: hrefWith("/cash", { month, type: t.value }) }))}
        />
        <DateParamInput kind="month" value={month} />
        <DownloadLink href={hrefWith("/cash/export", { month })} />
        <CashDialog categories={categories} defaultDate={newDate} />
      </PageHeader>
      <PageBody>
        {filtered.length === 0 ? (
          <EmptyState title="Belum ada transaksi di bulan ini." />
        ) : (
          <Card title={`${filtered.length} transaksi`} action={canSeeFinance(viewer.role) && <b>{total}</b>}>
            <CashTable
              transactions={filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)}
              categories={categories}
            />
            <Pagination
              page={page}
              pageCount={pageCount}
              hrefFor={(next) => hrefWith("/cash", { month, type, page: next })}
            />
          </Card>
        )}
      </PageBody>
    </>
  );
}
