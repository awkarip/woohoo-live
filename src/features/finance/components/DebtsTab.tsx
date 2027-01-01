import { KpiGrid } from "@/components/KpiGrid";
import type { DebtTotal } from "@/domain/debt";
import { DEBT_KINDS } from "@/domain/types";
import { formatRupiah } from "@/lib/format";
import type { FinanceData } from "../lib/load-finance";
import type { DebtData } from "../lib/load-obligations";
import { DebtList } from "./DebtList";

const TITLES = { receivable: "Sisa piutang", payable: "Sisa hutang", advance: "Sisa kasbon" } as const;

function noteOf({ open, overdue }: DebtTotal): string {
  if (open === 0) return "Tidak ada yang belum lunas";
  return overdue === 0 ? `${open} belum lunas` : `${open} belum lunas, ${overdue} lewat jatuh tempo`;
}

export function DebtsTab({ data, debtData }: { data: FinanceData; debtData: DebtData }) {
  return (
    <>
      <KpiGrid
        cards={DEBT_KINDS.map((kind) => ({
          title: TITLES[kind],
          value: formatRupiah(debtData.totals[kind].remaining),
          note: noteOf(debtData.totals[kind]),
        }))}
      />
      <p className="text-[13px] text-muted">
        Sisa di sini adalah posisi sekarang. Yang sudah lunas tetap tampil kalau ada kegiatannya sejak bulan yang dipilih.
      </p>
      {DEBT_KINDS.map((kind) => (
        <DebtList key={kind} kind={kind} data={data} debtData={debtData} />
      ))}
    </>
  );
}
