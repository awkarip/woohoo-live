import { Card } from "@/components/Card";
import type { Company } from "@/domain/company";
import type { CashCategory, Wallet } from "@/domain/types";
import { formatDate, formatMonth, formatRupiah } from "@/lib/format";
import type { Slip } from "../lib/slip";
import { PayDialog } from "./PayDialog";
import { PayslipSheet } from "./PayslipSheet";
import { PrintButton } from "./PrintButton";

interface PayslipViewProps {
  slip: Slip;
  month: string;
  agencyName: string;
  company: Company;
  wallets: Wallet[];
  categories: CashCategory[];
  /** Tombol isian slip, berbeda untuk tiap jenis penerima. Kosong kalau sudah terkunci. */
  inputDialog: React.ReactNode;
}

export function PayslipView({ slip, month, agencyName, company, wallets, categories, inputDialog }: PayslipViewProps) {
  const { paid, problem, warnings, advanceRemaining } = slip;
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] print:block">
      <PayslipSheet slip={slip} month={month} agencyName={agencyName} company={company} />
      <div className="space-y-5 print:hidden">
        <Card title={paid ? "Sudah dibayar" : "Belum dibayar"} subtitle={paid ? `Tercatat di Kas ${formatDate(paid.date)}.` : undefined}>
          {warnings.length > 0 && (
            <ul className="mb-3 list-disc space-y-1 pl-4 text-[13px] text-warn">
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          )}
          {problem && <p className="mb-3 text-[13px] font-medium text-danger">{problem}</p>}
          {paid && paid.cashNet !== slip.net && (
            <p className="mb-3 text-[13px] text-warn">
              Di Kas tercatat {formatRupiah(paid.cashNet)}, beda dari slipnya. Periksa transaksinya di halaman Kas.
            </p>
          )}
          {!paid && advanceRemaining > 0 && <p className="mb-3 text-[13px] text-muted">Sisa kasbon {formatRupiah(advanceRemaining)}.</p>}
          <div className="flex flex-wrap items-center gap-3">
            {!paid && !problem && <PayDialog kind={slip.kind} person={slip} amounts={slip} {...{ month, wallets, categories }} />}
            {inputDialog}
            <PrintButton fileName={`${slip.title} ${slip.name} ${formatMonth(month)}`} />
          </div>
        </Card>
      </div>
    </div>
  );
}
