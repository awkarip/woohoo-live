import { TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { saveInvestorCash } from "@/data/investor-actions";
import { todayInJakarta } from "@/domain/calendar";
import { investorCapital, investorCategories, type Investor } from "@/domain/investor";
import type { CashCategory, CashType, Wallet } from "@/domain/types";
import { formatRupiah } from "@/lib/format";
import { MissingCategory } from "./MissingCategory";
import { MoneyFields } from "./MoneyFields";

interface InvestorCashDialogProps {
  investor: Investor;
  type: CashType;
  wallets: Wallet[];
  categories: CashCategory[];
}

export function InvestorCashDialog({ investor, type, wallets, categories }: InvestorCashDialogProps) {
  const isIncome = type === "income";
  const allowed = investorCategories(categories, type);
  return (
    <FormDialog
      trigger={isIncome ? "Modal masuk" : "Kembalikan"}
      triggerLabel={`${isIncome ? "Modal masuk dari" : "Kembalikan modal"} ${investor.name}`}
      title={isIncome ? `Modal masuk dari ${investor.name}` : `Kembalikan modal ${investor.name}`}
      action={saveInvestorCash}
    >
      <input type="hidden" name="investorId" value={investor.id} />
      <input type="hidden" name="type" value={type} />
      <TextField label="Tanggal" name="date" type="date" defaultValue={todayInJakarta()} required />
      <TextField label="Nominal (Rp)" name="amount" placeholder="10.000.000" inputMode="numeric" required />
      <MoneyFields type={type} wallets={wallets} categories={allowed} />
      {allowed.length === 0 && <MissingCategory purpose="modal investor" type={isIncome ? "uang masuk" : "uang keluar"} />}
      <TextField label="Nomor bukti" name="reference" maxLength={100} placeholder="Boleh kosong" />
      <p className="text-[13px] text-muted">
        {isIncome ? "Tercatat di Kas dan menambah saldo, tapi tidak dihitung sebagai laba." : `Sisa modalnya ${formatRupiah(investorCapital(investor).remaining)}.`}
      </p>
    </FormDialog>
  );
}
