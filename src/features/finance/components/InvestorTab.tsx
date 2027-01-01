import { Card } from "@/components/Card";
import { KpiGrid } from "@/components/KpiGrid";
import { Tag } from "@/components/Tag";
import { investorCapital, type Investor } from "@/domain/investor";
import { formatRupiah } from "@/lib/format";
import type { FinanceData } from "../lib/load-finance";
import { InvestorCashDialog } from "./InvestorCashDialog";
import { InvestorDialog } from "./InvestorDialog";

export function InvestorTab({ data, investors }: { data: FinanceData; investors: Investor[] }) {
  const { wallets, categories } = data;
  const total = investorCapital({ movements: investors.flatMap((i) => i.movements) });
  return (
    <>
      <KpiGrid
        cards={[
          { title: "Modal masuk", value: formatRupiah(total.paidIn), note: `${investors.length} investor` },
          { title: "Sudah dikembalikan", value: formatRupiah(total.returned), note: "Pengembalian modal" },
          { title: "Sisa modal", value: formatRupiah(total.remaining), note: "Posisi sekarang" },
        ]}
      />
      <Card title="Investor" subtitle="Modal tidak dihitung sebagai laba. Bagi hasil belum dihitung." action={<InvestorDialog />}>
        {investors.length === 0 && <p className="text-muted">Belum ada investor.</p>}
        <ul className="divide-y divide-line">
          {investors.map((investor) => {
            const { paidIn, returned, remaining } = investorCapital(investor);
            return (
              <li key={investor.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                <span className="min-w-0 flex-1 basis-52">
                  <span className="flex flex-wrap items-center gap-2">
                    <b>{investor.name}</b>
                    {investor.status === "NONAKTIF" && <Tag value={investor.status} />}
                  </span>
                  <span className="text-xs text-muted">{[investor.code, investor.note].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="text-right tabular-nums">
                  <b className="block">Sisa {formatRupiah(remaining)}</b>
                  <span className="text-xs text-muted">
                    {formatRupiah(returned)} dari {formatRupiah(paidIn)} dikembalikan
                  </span>
                </span>
                <span className="flex gap-2">
                  <InvestorCashDialog type="income" {...{ investor, wallets, categories }} />
                  {remaining > 0 && <InvestorCashDialog type="expense" {...{ investor, wallets, categories }} />}
                  <InvestorDialog investor={investor} />
                </span>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
