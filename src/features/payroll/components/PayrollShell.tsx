import Link from "next/link";
import { DateParamInput } from "@/components/DateParamInput";
import { DownloadLink } from "@/components/DownloadLink";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { loadTypedSalaries } from "@/data/load-typed-salaries";
import * as queries from "@/data/queries";
import type { Viewer } from "@/data/viewer";
import { pageTitle } from "@/lib/navigation";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";
import type { Slip } from "../lib/slip";
import { PayslipView } from "./PayslipView";
import { TypedSalaryNotice } from "./TypedSalaryNotice";

export function ListHeader({ tab, month, children }: { tab: Slip["kind"]; month: string; children?: React.ReactNode }) {
  return (
    <PageHeader {...pageTitle("payroll", tab)}>
      <DateParamInput kind="month" value={month} />
      <DownloadLink href={hrefWith(ROUTES.payrollExport, { month })} />
      {children}
    </PageHeader>
  );
}

export async function SlipPage({ viewer, month, slip, inputDialog }: { viewer: Viewer; month: string; slip: Slip; inputDialog: React.ReactNode }) {
  const [company, wallets, categories, typed] = await Promise.all([queries.getCompany(viewer), queries.listWallets(viewer), queries.listCashCategories(viewer), slip.paid ? [] : loadTypedSalaries(viewer, month)]);
  return (
    <>
      <PageHeader section="Gaji" title={`${slip.title} ${slip.name}`}>
        <Link href={hrefWith(ROUTES.payroll, { month, tab: slip.kind })} className="font-semibold text-accent">
          Kembali ke daftar
        </Link>
        <DateParamInput kind="month" value={month} />
      </PageHeader>
      <PageBody>
        <TypedSalaryNotice month={month} typed={typed} />
        <PayslipView agencyName={viewer.agencyName} {...{ company, slip, month, wallets, categories, inputDialog }} />
      </PageBody>
    </>
  );
}
