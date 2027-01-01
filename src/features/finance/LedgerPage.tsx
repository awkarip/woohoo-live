import type { RawParams } from "@/lib/search-params";
import { FinanceFrame } from "./components/FinanceFrame";
import { LedgerTab } from "./components/LedgerTab";
import { loadFinancePage } from "./lib/load-page";

/** Keuangan > Buku kas. */
export async function LedgerPage({ params }: { params: RawParams }) {
  const { data } = await loadFinancePage(params);
  return (
    <FinanceFrame page="ledger" data={data}>
      <LedgerTab data={data} params={params} />
    </FinanceFrame>
  );
}
