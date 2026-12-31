import { SelectField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { saveCash } from "@/data/finance-actions";
import type { CashCategory, CashTransaction, CashType } from "@/domain/types";
import { formatNumber } from "@/lib/format";

interface CashDialogProps {
  categories: CashCategory[];
  /** Kosong berarti menambah transaksi baru. */
  transaction?: CashTransaction;
  defaultDate: string;
}

export function CashDialog({ categories, transaction, defaultDate }: CashDialogProps) {
  const optionsOf = (type: CashType) =>
    categories.filter((c) => c.type === type).map((c) => ({ value: c.id, label: c.name }));

  return (
    <FormDialog
      trigger={transaction ? "Ubah" : "Tambah transaksi"}
      triggerLabel={transaction && `Ubah ${transaction.code}`}
      primary={!transaction}
      title={transaction ? `Ubah transaksi ${transaction.code}` : "Tambah transaksi"}
      action={saveCash}
    >
      <input type="hidden" name="id" value={transaction?.id ?? ""} />
      <TextField label="Tanggal" name="date" type="date" defaultValue={defaultDate} required />
      <SelectField
        label="Kategori"
        name="categoryId"
        defaultValue={transaction?.categoryId ?? ""}
        placeholder="Pilih kategori"
        groups={[
          { label: "Uang masuk", options: optionsOf("income") },
          { label: "Uang keluar", options: optionsOf("expense") },
        ]}
      />
      <TextField label="Keterangan" name="description" defaultValue={transaction?.description} maxLength={300} required />
      <div className="grid grid-cols-[1fr_2fr] gap-3">
        <TextField
          label="Qty"
          name="qty"
          defaultValue={String(transaction?.qty ?? 1).replace(".", ",")}
          inputMode="decimal"
        />
        <TextField
          label="Nominal (Rp)"
          name="amount"
          defaultValue={transaction && formatNumber(transaction.amount)}
          placeholder="250.000"
          inputMode="numeric"
          required
        />
      </div>
    </FormDialog>
  );
}
