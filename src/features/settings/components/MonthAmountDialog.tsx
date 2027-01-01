import { TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { saveFirstBalance, saveRate } from "@/data/finance-actions";
import { formatMonth } from "@/lib/format";

interface MonthAmountDialogProps {
  kind: "rate" | "balance";
  trigger: string;
  /** Tombol tambah di kepala kartu. */
  isNew?: boolean;
  month: string;
  /** Kosong berarti belum pernah diisi. */
  amount?: number;
}

const TEXT = {
  rate: {
    title: "Kurs USD",
    amount: "Kurs (Rp per USD)",
    placeholder: "16.500",
    hint: "Mengubah kurs ikut mengubah omzet bulan ini, dan bulan sesudahnya yang belum punya kurs sendiri.",
  },
  balance: {
    title: "Saldo awal kas",
    amount: "Saldo (Rp)",
    placeholder: "5.000.000",
    hint: "Pilih bulan pertama yang dicatat. Transaksi sebelum bulan itu tidak ikut dihitung. Saldo minus ditulis dengan tanda - di depan.",
  },
};

/** Titik ribuan dan koma desimal, tanpa pembulatan. */
const toInput = (value: number) => value.toLocaleString("id-ID", { maximumFractionDigits: 2 });

export function MonthAmountDialog({ kind, trigger, isNew, month, amount }: MonthAmountDialogProps) {
  const text = TEXT[kind];
  // Kurs yang sudah ada dikunci bulannya, supaya mengubah tidak diam-diam menambah bulan lain.
  const isMonthLocked = kind === "rate" && amount !== undefined;
  return (
    <FormDialog
      trigger={trigger}
      triggerLabel={amount === undefined ? undefined : `Ubah ${text.title} ${formatMonth(month)}`}
      secondary={isNew}
      title={isMonthLocked ? `${text.title} ${formatMonth(month)}` : text.title}
      action={kind === "rate" ? saveRate : saveFirstBalance}
    >
      {isMonthLocked ? (
        <input type="hidden" name="month" value={month} />
      ) : (
        <TextField label="Bulan" name="month" type="month" defaultValue={month} required />
      )}
      <TextField
        label={text.amount}
        name="amount"
        defaultValue={amount === undefined ? undefined : toInput(amount)}
        placeholder={text.placeholder}
        required
      />
      <p className="text-[13px] text-muted">{text.hint}</p>
    </FormDialog>
  );
}
