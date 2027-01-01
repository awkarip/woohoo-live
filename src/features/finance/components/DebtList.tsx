import { Card } from "@/components/Card";
import { Tag } from "@/components/Tag";
import { debtPaid, debtRemaining, debtState } from "@/domain/debt";
import type { DebtKind } from "@/domain/types";
import { DEBT_LABELS, formatDate, formatRupiah } from "@/lib/format";
import type { FinanceData } from "../lib/load-finance";
import type { DebtData } from "../lib/load-obligations";
import { DebtDialog } from "./DebtDialog";
import { DebtPaymentDialog } from "./DebtPaymentDialog";

const SUBTITLES = {
  receivable: "Orang lain belum membayar ke agensi.",
  payable: "Agensi belum membayar ke orang lain.",
  advance: "Uang yang dipinjam host atau karyawan dari agensi.",
} as const;

export function DebtList({ kind, data, debtData }: { kind: DebtKind; data: FinanceData; debtData: DebtData }) {
  const { today, hosts, staff, nameOf } = debtData;
  const { categories, wallets } = data;
  const debts = debtData.debts.filter((d) => d.kind === kind);
  return (
    <Card title={DEBT_LABELS[kind]} subtitle={SUBTITLES[kind]} action={<DebtDialog {...{ kind, hosts, staff, wallets, categories, today }} />}>
      {debts.length === 0 && <p className="text-muted">Belum ada {DEBT_LABELS[kind].toLowerCase()}.</p>}
      <ul className="divide-y divide-line">
        {debts.map((d) => {
          const paid = debtPaid(d);
          const remaining = debtRemaining(d);
          return (
            <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
              <span className="min-w-0 flex-1 basis-52">
                <span className="flex flex-wrap items-center gap-2">
                  <b>{nameOf(d)}</b>
                  <Tag value={debtState(d, today)} />
                </span>
                <span className="text-xs text-muted">
                  {[d.code, formatDate(d.date), d.dueDate && `Jatuh tempo ${formatDate(d.dueDate)}`, d.note].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className="text-right tabular-nums">
                <b className="block">Sisa {formatRupiah(remaining)}</b>
                <span className="text-xs text-muted">
                  {formatRupiah(paid)} dari {formatRupiah(d.amount)} dibayar
                </span>
              </span>
              <span className="flex gap-2">
                {remaining > 0 && <DebtPaymentDialog debt={d} name={nameOf(d)} {...{ wallets, categories, today }} />}
                <DebtDialog debt={d} {...{ kind, hosts, staff, wallets, categories, today }} />
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
