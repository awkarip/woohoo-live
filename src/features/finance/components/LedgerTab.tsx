import { Card } from "@/components/Card";
import { KpiGrid } from "@/components/KpiGrid";
import { Pagination } from "@/components/Pagination";
import { SearchParam } from "@/components/SearchParam";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import { SelectParam } from "@/components/SelectParam";
import { LEDGER_KINDS, searchLedger, type LedgerKind } from "@/domain/ledger-search";
import { buildLedger, visibleWallets } from "@/domain/wallet";
import { formatRupiah } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith, readOption, readPage, type RawParams } from "@/lib/search-params";
import type { FinanceData } from "../lib/load-finance";
import { LedgerTable } from "./LedgerTable";
import { TransferList } from "./TransferList";

const PAGE_SIZE = 25;
const KIND_LABELS: Record<LedgerKind, string> = { all: "Semua jenis", in: "Uang masuk", out: "Uang keluar", transfer: "Transfer" };
const balanceText = (value: number | null) => (value === null ? "Belum ada" : formatRupiah(value));

export function LedgerTab({ data, params }: { data: FinanceData; params: RawParams }) {
  const { month, wallets, start, end, cash, transfers, categories } = data;
  const wallet = readOption(params, "wallet", ["all", ...wallets.map((w) => w.id)], "all");
  const walletId = wallet === "all" ? null : wallet;
  const ledger = buildLedger({ walletId, wallets, start, cash, transfers });
  const kind = readOption(params, "kind", LEDGER_KINDS, "all");
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const rows = searchLedger(ledger.rows, kind, query, new Map(categories.map((c) => [c.id, c.name])));
  const isFiltered = kind !== "all" || query !== "";
  const pageCount = Math.ceil(rows.length / PAGE_SIZE);
  const page = readPage(params, pageCount);
  const hrefFor = (changes: Record<string, string | number>) =>
    hrefWith(ROUTES.financeLedger, { month, wallet, ...(kind === "all" ? {} : { kind }), ...(query ? { q: query } : {}), ...changes });

  const shown = visibleWallets(wallets, end);
  const selected = wallets.find((w) => w.id === walletId);
  const choices = selected && !shown.includes(selected) ? [...shown, selected] : shown;

  return (
    <>
      <div className="overflow-x-auto">
        <SegmentedLinks
          label="Rekening"
          active={wallet}
          items={[{ value: "all", label: "Semua rekening" }, ...choices.map((w) => ({ value: w.id, label: w.name }))].map((item) => ({
            ...item,
            href: hrefFor({ wallet: item.value }),
          }))}
        />
      </div>
      <KpiGrid
        cards={[
          { title: "Saldo awal", value: balanceText(ledger.opening), note: "Di awal bulan" },
          { title: "Masuk", value: formatRupiah(ledger.moneyIn), note: walletId ? "Termasuk transfer masuk" : "Tanpa transfer" },
          { title: "Keluar", value: formatRupiah(ledger.moneyOut), note: walletId ? "Termasuk transfer keluar" : "Tanpa transfer" },
          { title: "Saldo akhir", value: balanceText(ledger.closing), note: "Di akhir bulan" },
        ]}
      />
      <Card
        title={`${rows.length} mutasi`}
        subtitle={isFiltered ? `Jumlahnya ${formatRupiah(rows.reduce((sum, row) => sum + row.amount, 0))}. Saldo di tiap baris tetap saldo sebenarnya.` : "Terbaru di atas. Klik keterangannya untuk membuka di Kas."}
      >
        <div className="mb-2 flex flex-wrap gap-2">
          <SearchParam label="Cari mutasi" value={query} placeholder="Cari nama, kode, nominal" />
          <SelectParam label="Jenis mutasi" param="kind" value={kind} options={LEDGER_KINDS.filter((value) => value !== "transfer" || walletId !== null).map((value) => ({ value, label: KIND_LABELS[value] }))} />
        </div>
        {rows.length === 0 ? (
          <p className="py-6 text-center text-muted">{isFiltered ? "Tidak ada mutasi yang cocok." : "Belum ada mutasi di bulan ini."}</p>
        ) : (
          <>
            <LedgerTable
              month={month}
              rows={rows.toReversed().slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)}
              categories={categories}
              wallets={wallets}
              showWallet={walletId === null}
            />
            <Pagination page={page} pageCount={pageCount} hrefFor={(next) => hrefFor({ page: next })} />
          </>
        )}
      </Card>
      <TransferList transfers={transfers} wallets={wallets} month={month} />
    </>
  );
}
