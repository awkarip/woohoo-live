import { SelectField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { saveTransfer } from "@/data/finance-actions";
import { monthOf, todayInJakarta } from "@/domain/calendar";
import type { Wallet, WalletTransfer } from "@/domain/types";
import { formatNumber } from "@/lib/format";

interface TransferDialogProps {
  wallets: Wallet[];
  month: string;
  /** Kosong berarti menambah transfer baru. */
  transfer?: WalletTransfer;
}

export function TransferDialog({ wallets, month, transfer }: TransferDialogProps) {
  const today = todayInJakarta();
  const optionsFor = (current?: string) =>
    wallets.filter((w) => w.status === "AKTIF" || w.id === current).map((w) => ({ value: w.id, label: w.name }));

  return (
    <FormDialog
      trigger={transfer ? "Ubah" : "Transfer"}
      triggerLabel={transfer && `Ubah ${transfer.code}`}
      secondary={!transfer}
      title={transfer ? `Ubah transfer ${transfer.code}` : "Transfer antar rekening"}
      action={saveTransfer}
    >
      <input type="hidden" name="id" value={transfer?.id ?? ""} />
      <TextField
        label="Tanggal"
        name="date"
        type="date"
        defaultValue={transfer?.date ?? (month === monthOf(today) ? today : `${month}-01`)}
        required
      />
      <SelectField label="Dari" name="fromId" defaultValue={transfer?.fromId ?? ""} placeholder="Pilih rekening" options={optionsFor(transfer?.fromId)} />
      <SelectField label="Ke" name="toId" defaultValue={transfer?.toId ?? ""} placeholder="Pilih rekening" options={optionsFor(transfer?.toId)} />
      <TextField
        label="Nominal (Rp)"
        name="amount"
        defaultValue={transfer && formatNumber(transfer.amount)}
        placeholder="1.000.000"
        inputMode="numeric"
        required
      />
      <TextField label="Catatan" name="note" defaultValue={transfer?.note} maxLength={300} placeholder="Boleh kosong" />
      <p className="text-[13px] text-muted">
        Hanya memindah uang sendiri, jadi tidak mengubah laba rugi. Biaya admin dicatat terpisah sebagai uang keluar di halaman Kas.
      </p>
    </FormDialog>
  );
}
