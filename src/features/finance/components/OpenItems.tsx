import Link from "next/link";
import { Card } from "@/components/Card";
import { investorCapital, type Investor } from "@/domain/investor";
import { pendingWithdrawals } from "@/domain/payout";
import { formatMonth, formatRupiah } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";
import type { DebtData, PayoutData } from "../lib/load-obligations";

interface OpenItemsProps {
  month: string;
  debts: DebtData;
  payout: PayoutData;
  investors: Investor[];
}

/** Uang yang belum masuk dan belum keluar, jadi belum kelihatan di saldo. */
export function OpenItems({ month, debts, payout, investors }: OpenItemsProps) {
  const { receivable, payable, advance } = debts.totals;
  const pending = pendingWithdrawals(payout.byAccount);
  const late = (count: number) => (count > 0 ? `${count} lewat jatuh tempo` : "");
  const capital = investorCapital({ movements: investors.flatMap((i) => i.movements) }).remaining;
  const sections = [
    {
      title: "Akan masuk",
      rows: [
        { name: "Koin belum ditarik", note: `perkiraan, live ${formatMonth(month)}`, value: pending.reduce((sum, row) => sum + row.remaining, 0), path: ROUTES.financePayout },
        { name: "Saweria belum masuk kas", note: `dari isian gaji, live ${formatMonth(month)}`, value: payout.saweria.remaining, path: ROUTES.financePayout },
        { name: "Piutang", note: late(receivable.overdue), value: receivable.remaining, path: ROUTES.financeDebts },
        { name: "Kasbon", note: late(advance.overdue), value: advance.remaining, path: ROUTES.financeDebts },
      ],
    },
    {
      title: "Harus dibayar",
      rows: [
        { name: "Hutang", note: late(payable.overdue), value: payable.remaining, path: ROUTES.financeDebts },
        { name: "Sisa modal investor", note: "", value: capital, path: ROUTES.financeInvestors },
      ],
    },
  ];
  return (
    <Card title="Belum masuk dan belum dibayar" subtitle="Posisi sekarang, belum ada di saldo kas.">
      {sections.map((section) => (
        <div key={section.title} className="mb-3 last:mb-0">
          <h3 className="text-xs font-semibold text-muted">{section.title}</h3>
          <ul className="divide-y divide-line">
            {section.rows.map((row) => (
              <li key={row.name} className="flex items-baseline justify-between gap-3 py-2">
                <span className="min-w-0">
                  <Link href={hrefWith(row.path, { month })} className="hover:text-accent">
                    {row.name}
                  </Link>
                  {row.note && <span className={`ml-1.5 text-xs ${row.note.includes("lewat") ? "text-danger" : "text-muted"}`}>{row.note}</span>}
                </span>
                <span className={`whitespace-nowrap tabular-nums ${row.value === 0 ? "text-muted" : "font-bold"}`}>{row.value === 0 ? "-" : formatRupiah(row.value)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Card>
  );
}
