import Link from "next/link";
import { Pagination } from "@/components/Pagination";
import { SearchParam } from "@/components/SearchParam";
import { SelectParam } from "@/components/SelectParam";
import { groupCashByDay } from "@/domain/cash-insight";
import { CASH_SORTS, sortCash, type CashSort } from "@/domain/cash-chart";
import { netCash } from "@/domain/finance";
import { CASH_ISSUE_HINTS, CASH_ISSUE_LABELS, formatRupiah } from "@/lib/format";
import { readPage, type RawParams } from "@/lib/search-params";
import { PROOFS, type CashViewData } from "../lib/cash-view";
import type { CashData } from "../lib/load-cash";
import { CashDays } from "./CashDays";
import { CashRows } from "./CashRows";

const DAYS_PER_PAGE = 10;
const ROWS_PER_PAGE = 30;
const SORT_LABELS: Record<CashSort, string> = { newest: "Terbaru", oldest: "Terlama", largest: "Nominal terbesar", smallest: "Nominal terkecil", name: "Nama A-Z" };
const PROOF_LABELS = { any: "Semua bukti", missing: "Belum ada bukti", attached: "Ada bukti" };

interface CashListProps {
  params: RawParams;
  view: CashViewData;
  data: CashData;
}

/** Urut tanggal dikelompokkan per hari. Urutan lain menjadi satu daftar, dengan tanggal di tiap baris. */
export function CashList({ params, view, data }: CashListProps) {
  const { categories, wallets, accounts, isClosed, showTotals } = data;
  const { listed, sort, account, filter, isSearching } = view;
  const lists = { categories, wallets, accounts, isClosed, hasExpense: listed.some((t) => t.type === "expense") };
  const isByDate = sort === "newest" || sort === "oldest";
  const newestFirst = groupCashByDay(listed);
  const days = sort === "oldest" ? newestFirst.toReversed().map((day) => ({ ...day, transactions: day.transactions.toReversed() })) : newestFirst;
  const size = isByDate ? DAYS_PER_PAGE : ROWS_PER_PAGE;
  const pageCount = Math.ceil((isByDate ? days.length : listed.length) / size);
  const page = readPage(params, pageCount);
  const from = (page - 1) * size;

  return (
    <section aria-label="Transaksi" className="min-w-0 overflow-hidden rounded-xl border border-line bg-card max-lg:order-2">
      <div className="space-y-2 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 className="text-[15px] font-bold">
            {listed.length} transaksi
            {isSearching && showTotals && listed.length > 0 && <span className="ml-2 text-[13px] font-medium text-muted tabular-nums">{formatRupiah(Math.abs(netCash(listed)))}</span>}
          </h2>
          {account && (
            <Link href={view.clearHref} scroll={false} className="font-semibold text-accent">
              @{account.username}, tampilkan semua
            </Link>
          )}
          <SearchParam label="Cari transaksi" value={view.query} placeholder="Cari nama, kode, nominal" />
        </div>
        <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap sm:[&_select]:max-w-40">
          <SelectParam label={filter.param === "source" ? "Sumber uang masuk" : "Kategori"} {...filter} clears={["account"]} />
          <SelectParam label="Bukti" param="proof" value={view.proof} options={PROOFS.map((value) => ({ value, label: PROOF_LABELS[value] }))} />
          {view.checks.length > 0 && (
            <SelectParam label="Perlu dicek" param="check" value={view.check} options={[{ value: "", label: "Semua catatan" }, ...view.checks.map((value) => ({ value, label: CASH_ISSUE_LABELS[value] }))]} />
          )}
          <SelectParam label="Urutkan transaksi" param="sort" value={sort} options={CASH_SORTS.map((value) => ({ value, label: SORT_LABELS[value] }))} />
        </div>
        {view.check && <p className="text-xs text-muted">{CASH_ISSUE_HINTS[view.check]}</p>}
      </div>
      {listed.length === 0 && <p className="border-t border-line py-10 text-center text-muted">{isSearching ? "Tidak ada transaksi yang cocok." : "Belum ada transaksi di sini."}</p>}
      {isByDate ? (
        <CashDays days={days.slice(from, from + size)} showTotals={showTotals} isOpen={isSearching || account !== undefined} {...lists} />
      ) : (
        <div className="border-t border-line">
          <CashRows transactions={sortCash(listed, sort).slice(from, from + size)} showDate {...lists} />
        </div>
      )}
      <div className="px-4 pb-3">
        <Pagination page={page} pageCount={pageCount} hrefFor={view.pageHref} />
      </div>
    </section>
  );
}
