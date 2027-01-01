import type { RawParams } from "@/lib/search-params";
import { FinanceFrame } from "./components/FinanceFrame";
import { PayoutTab } from "./components/PayoutTab";
import { loadPayouts } from "./lib/load-obligations";
import { loadFinancePage } from "./lib/load-page";

/** Keuangan > Pencairan. */
export async function PayoutPage({ params }: { params: RawParams }) {
  const { viewer, month, data } = await loadFinancePage(params);
  return (
    <FinanceFrame page="payout" data={data}>
      <PayoutTab data={data} payout={await loadPayouts(viewer, month)} />
    </FinanceFrame>
  );
}
