import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { KpiGrid } from "@/components/KpiGrid";
import { HOST_SORTS, hostTotals, sortHosts } from "@/domain/host-result";
import { formatMinutes, formatNumber, formatPercent, formatRupiah } from "@/lib/format";
import { readOption, type RawParams } from "@/lib/search-params";
import { FinanceFrame } from "./components/FinanceFrame";
import { HostResultTable } from "./components/HostResultTable";
import { loadHostResults } from "./lib/load-hosts";
import { loadFinancePage } from "./lib/load-page";

const money = (value: number | null) => (value === null ? "Belum ada" : formatRupiah(value));

/** Keuangan > Hasil per host. */
export async function HostResultPage({ params }: { params: RawParams }) {
  const { viewer, month, data } = await loadFinancePage(params);
  const { rows, hasRate, hasRules } = await loadHostResults(viewer, month);
  const sort = readOption(params, "sort", HOST_SORTS, "result");
  const direction = readOption(params, "dir", ["asc", "desc"], sort === "name" ? "asc" : "desc");
  const totals = hostTotals(rows);
  const losing = rows.filter((r) => r.result !== null && r.result < 0).length;
  const missing = [!hasRate && "kurs", !hasRules && "aturan gaji"].filter(Boolean).join(" dan ");
  return (
    <FinanceFrame page="hosts" data={data}>
      {rows.length === 0 ? (
        <EmptyState title="Belum ada data live di bulan ini." />
      ) : (
        <>
          {missing && <p className="rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-warn">Isi {missing} dulu, supaya hasil tiap host bisa dihitung.</p>}
          <KpiGrid
            cards={[
              { title: "Perkiraan omzet", value: money(totals.revenue), note: `${formatNumber(totals.coins)} koin` },
              { title: "Gaji host", value: money(totals.pay), note: totals.payShare === null ? "" : `${formatPercent(totals.payShare)} dari omzet` },
              { title: "Hasil setelah gaji", value: money(totals.result), note: losing === 0 ? "Semua host menutup gajinya" : `${losing} host belum menutup gajinya` },
              { title: "Omzet per jam", value: money(totals.perHour), note: `${formatMinutes(totals.liveMin)} live` },
            ]}
          />
          <Card title="Hasil per host" subtitle="Klik judul kolom untuk mengurutkan, klik nama untuk membuka slip gajinya.">
            <HostResultTable rows={sortHosts(rows, sort, direction)} totals={totals} month={month} sort={sort} direction={direction} />
          </Card>
          <p className="text-[13px] text-muted">Omzet di sini perkiraan dari USD live dikali kurs, jadi belum tentu sama dengan uang yang sudah cair. Gaji yang belum dibayar memakai hitungan sementara.</p>
        </>
      )}
    </FinanceFrame>
  );
}
