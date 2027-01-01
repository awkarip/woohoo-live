import { loadClosingCheck } from "@/data/closing-check";
import type { RawParams } from "@/lib/search-params";
import { FinanceFrame } from "./components/FinanceFrame";
import { ClosingTab } from "./components/ClosingTab";
import { loadFinancePage } from "./lib/load-page";

/** Keuangan > Tutup buku. */
export async function ClosingPage({ params }: { params: RawParams }) {
  const { viewer, month, data } = await loadFinancePage(params);
  return (
    <FinanceFrame page="closing" data={data}>
      <ClosingTab data={data} check={await loadClosingCheck(viewer, month)} />
    </FinanceFrame>
  );
}
