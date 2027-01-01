import { DateParamInput } from "@/components/DateParamInput";
import { DownloadLink } from "@/components/DownloadLink";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { formatMonth } from "@/lib/format";
import { pageTitle } from "@/lib/navigation";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";
import type { FinanceData } from "../lib/load-finance";

interface FinanceFrameProps {
  /** Ujung alamat halamannya. */
  page: "finance" | "profit" | "income" | "expense" | "hosts" | "ledger" | "payout" | "debts" | "investors" | "closing";
  data: Pick<FinanceData, "month" | "start">;
  /** Pengganti pilihan bulan. */
  controls?: React.ReactNode;
  children: React.ReactNode;
}

/** Judul dan pilihan bulan yang sama di semua halaman Keuangan. */
export function FinanceFrame({ page, data, controls, children }: FinanceFrameProps) {
  const { month, start } = data;
  return (
    <>
      <PageHeader {...pageTitle("finance", page)}>
        {controls ?? <DateParamInput kind="month" value={month} />}
        <DownloadLink href={hrefWith(ROUTES.financeExport, { month })} label={controls ? `Excel ${formatMonth(month)}` : undefined} />
      </PageHeader>
      <PageBody>
        {start.size === 0 && (
          <p className="rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-warn">
            Saldo belum bisa dihitung untuk periode ini. Periksa <b>Saldo awal kas</b> di Pengaturan.
          </p>
        )}
        {children}
      </PageBody>
    </>
  );
}
