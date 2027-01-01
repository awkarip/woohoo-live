import type { RawParams } from "@/lib/search-params";
import { FinanceFrame } from "./components/FinanceFrame";
import { DebtsTab } from "./components/DebtsTab";
import { loadDebts } from "./lib/load-obligations";
import { loadFinancePage } from "./lib/load-page";

/** Keuangan > Utang piutang. */
export async function DebtsPage({ params }: { params: RawParams }) {
  const { viewer, month, data } = await loadFinancePage(params);
  return (
    <FinanceFrame page="debts" data={data}>
      <DebtsTab data={data} debtData={await loadDebts(viewer, month)} />
    </FinanceFrame>
  );
}
