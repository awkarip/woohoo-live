import { listInvestors } from "@/data/queries";
import type { RawParams } from "@/lib/search-params";
import { FinanceFrame } from "./components/FinanceFrame";
import { InvestorTab } from "./components/InvestorTab";
import { loadFinancePage } from "./lib/load-page";

/** Keuangan > Investor. */
export async function InvestorsPage({ params }: { params: RawParams }) {
  const { viewer, data } = await loadFinancePage(params);
  return (
    <FinanceFrame page="investors" data={data}>
      <InvestorTab data={data} investors={await listInvestors(viewer)} />
    </FinanceFrame>
  );
}
