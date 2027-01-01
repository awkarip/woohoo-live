import { redirect } from "next/navigation";
import { PageBody } from "@/components/PageHeader";
import { sumCash } from "@/domain/finance";
import { formatPeriod } from "@/lib/compare";
import { ROUTES } from "@/lib/routes";
import { hrefWith, type RawParams } from "@/lib/search-params";
import { CashList } from "./components/CashList";
import { CashSummary } from "./components/CashSummary";
import { CashHeader, CashInputArea } from "./components/CashTop";
import { RankCard } from "./components/RankCard";
import { buildCashView } from "./lib/cash-view";
import { loadCash } from "./lib/load-cash";

/** Kas > Semua transaksi. */
export async function AllCashPage({ params }: { params: RawParams }) {
  // Alamat lama sebelum halamannya dipisah.
  if (params.type === "income" || params.type === "expense") {
    redirect(hrefWith(params.type === "income" ? ROUTES.cashIncome : ROUTES.cashExpense, typeof params.month === "string" ? { month: params.month } : {}));
  }
  const data = await loadCash(params);
  const { month, range, cash, previous, showTotals } = data;
  const view = buildCashView({ ...data, params, type: "all" });

  return (
    <>
      <CashHeader page="cash" month={month} />
      <PageBody>
        <CashInputArea type="all" data={data} />
        {showTotals && cash.length > 0 && <CashSummary type="all" cash={cash} previous={previous} period={formatPeriod(range)} />}
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_340px]">
          <CashList params={params} view={view} data={data} />
          <RankCard title="Uang keluar ke mana" rows={view.ranking} range={range} total={showTotals ? sumCash(cash, "expense") : undefined} />
        </div>
      </PageBody>
    </>
  );
}
