import Link from "next/link";
import { ClosedMonthNotice } from "@/components/ClosedMonthNotice";
import { DateParamInput } from "@/components/DateParamInput";
import { DownloadLink } from "@/components/DownloadLink";
import { PageHeader } from "@/components/PageHeader";
import { BORDERED_BUTTON } from "@/components/styles";
import { monthOf } from "@/domain/calendar";
import { suggestCash } from "@/domain/cash-insight";
import { payoutCategories } from "@/domain/payout";
import { lastWallets } from "@/domain/withdrawal";
import { pageTitle } from "@/lib/navigation";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";
import type { CashView } from "../lib/cash-view";
import type { CashData } from "../lib/load-cash";
import { CashEntry } from "./CashEntry";

export function CashHeader({ page, month, showImport = false }: { page: "cash" | "income" | "expense"; month: string; showImport?: boolean }) {
  return (
    <PageHeader {...pageTitle("cash", page)}>
      <DateParamInput kind="month" value={month} />
      {showImport && (
        <Link href={hrefWith(ROUTES.cashBackstage, { month })} className={BORDERED_BUTTON}>
          Impor Backstage
        </Link>
      )}
      <DownloadLink href={hrefWith(ROUTES.cashExport, { month })} />
    </PageHeader>
  );
}

/** Form mencatat kas, atau pemberitahuan kalau bulannya sudah ditutup. */
export function CashInputArea({ type, data }: { type: CashView; data: CashData }) {
  const { month, today, recent, categories, wallets, accounts, isClosed } = data;
  if (isClosed) return <ClosedMonthNotice month={month} />;
  return (
    <CashEntry
      key={month}
      view={type}
      categories={categories}
      wallets={wallets}
      accounts={accounts}
      suggestions={suggestCash(recent)}
      payoutCategory={payoutCategories(recent, categories)}
      lastWallet={lastWallets(recent)}
      defaultMonth={month}
      defaultDate={month === monthOf(today) ? today : `${month}-01`}
    />
  );
}
