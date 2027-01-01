import { TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { payDebt } from "@/data/debt-actions";
import { debtCategories, debtRemaining, settlementType } from "@/domain/debt";
import type { CashCategory, Debt, Wallet } from "@/domain/types";
import { formatNumber, formatRupiah } from "@/lib/format";
import { MissingCategory } from "./MissingCategory";
import { MoneyFields } from "./MoneyFields";

interface DebtPaymentDialogProps {
  debt: Debt;
  name: string;
  wallets: Wallet[];
  categories: CashCategory[];
  today: string;
}

export function DebtPaymentDialog({ debt, name, wallets, categories, today }: DebtPaymentDialogProps) {
  const type = settlementType(debt.kind);
  const allowed = debtCategories(categories, debt.kind, type);
  const remaining = debtRemaining(debt);
  return (
    <FormDialog trigger="Bayar" triggerLabel={`Bayar ${debt.code}`} title={`Pembayaran ${debt.code} ${name}`} action={payDebt}>
      <input type="hidden" name="debtId" value={debt.id} />
      <input type="hidden" name="name" value={name} />
      <TextField label="Tanggal" name="date" type="date" defaultValue={today} required />
      <TextField label="Nominal (Rp)" name="amount" defaultValue={formatNumber(remaining)} inputMode="numeric" required />
      <MoneyFields type={type} wallets={wallets} categories={allowed} />
      {allowed.length === 0 && debt.kind === "advance" && <MissingCategory purpose="kasbon" type="uang masuk" />}
      <TextField label="Nomor bukti" name="reference" maxLength={100} placeholder="Boleh kosong" />
      <p className="text-[13px] text-muted">Sisa {formatRupiah(remaining)}. Boleh dicicil, dan otomatis tercatat di Kas.</p>
    </FormDialog>
  );
}
