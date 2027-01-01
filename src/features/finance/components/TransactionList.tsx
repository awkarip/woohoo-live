import Link from "next/link";
import { Card } from "@/components/Card";
import { Pagination } from "@/components/Pagination";
import { SelectParam } from "@/components/SelectParam";
import { monthOf } from "@/domain/calendar";
import { CASH_SORTS, type CashSort } from "@/domain/cash-chart";
import { cashValue } from "@/domain/finance";
import type { CashTransaction } from "@/domain/types";
import { formatDay, formatRupiah } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith, readPage, type RawParams } from "@/lib/search-params";
import type { BreakdownView } from "../lib/breakdown-view";
import type { SummaryData } from "../lib/load-summary";

const PAGE_SIZE = 12;
const SORT_LABELS: Record<CashSort, string> = { newest: "Terbaru", oldest: "Terlama", largest: "Terbesar", smallest: "Terkecil", name: "Nama A-Z" };

/** Transaksi di balik baris laporan yang dipilih. */
export function TransactionList({ params, data, view }: { params: RawParams; data: SummaryData; view: BreakdownView }) {
  const { listed, title, order } = view;
  const categories = new Map(data.categories.map((c) => [c.id, c.name]));
  const wallets = new Map(data.wallets.map((w) => [w.id, w.name]));
  const usernames = new Map(data.accounts.map((a) => [a.id, `@${a.username}`]));
  const pageCount = Math.ceil(listed.length / PAGE_SIZE);
  const page = readPage(params, pageCount);
  const detailOf = (t: CashTransaction) =>
    [categories.get(t.categoryId), usernames.get(t.payoutAccountId ?? ""), t.payee, wallets.get(t.walletId), t.items.length > 0 && `${t.items.length} barang`, t.type === "expense" && !t.hasReceipt && "belum ada bukti"].filter(Boolean).join(" · ");

  return (
    <Card
      title={title}
      subtitle={`${listed.length} transaksi, total ${formatRupiah(listed.reduce((sum, t) => sum + cashValue(t), 0))}`}
      action={
        <span className="flex items-center gap-3">
          <Link href={view.clearHref} scroll={false} className="font-semibold text-accent">
            Tutup
          </Link>
          <SelectParam label="Urutkan transaksi" param="order" value={order} options={CASH_SORTS.map((value) => ({ value, label: SORT_LABELS[value] }))} />
        </span>
      }
    >
      <ul className="divide-y divide-line">
        {listed.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((t) => (
          <li key={t.id} className="flex items-baseline gap-3 py-2">
            <span className="w-12 shrink-0 text-xs whitespace-nowrap text-muted">{formatDay(t.date)}</span>
            <span className="min-w-0 flex-1">
              <Link href={hrefWith(ROUTES.cash, { month: monthOf(t.date), q: t.code })} className="font-medium wrap-break-word hover:text-accent">
                {t.description}
              </Link>
              <span className="block text-xs text-muted">{detailOf(t)}</span>
            </span>
            <b className="font-semibold whitespace-nowrap tabular-nums">{formatRupiah(cashValue(t))}</b>
          </li>
        ))}
      </ul>
      <Pagination page={page} pageCount={pageCount} hrefFor={view.pageHref} />
    </Card>
  );
}
