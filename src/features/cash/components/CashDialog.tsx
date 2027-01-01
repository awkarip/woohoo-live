import { SelectField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { saveCash } from "@/data/finance-actions";
import { PAYOUT_KINDS, type CashCategory, type CashTransaction, type CashType, type TiktokAccount, type Wallet } from "@/domain/types";
import { formatDecimalInput, formatNumber, PAYOUT_LABELS } from "@/lib/format";
import { ROW_ACTION } from "./quick-styles";

interface CashDialogProps {
  categories: CashCategory[];
  wallets: Wallet[];
  accounts: TiktokAccount[];
  transaction: CashTransaction;
}

/** Mengubah transaksi. Yang baru dicatat lewat QuickCash. */
export function CashDialog({ categories, wallets, accounts, transaction }: CashDialogProps) {
  const optionsOf = (type: CashType) =>
    categories.filter((c) => c.type === type).map((c) => ({ value: c.id, label: c.name }));
  // Rekening nonaktif hanya muncul kalau transaksi ini memang memakainya.
  const usable = wallets.filter((w) => w.status === "AKTIF" || w.id === transaction.walletId);

  const category = categories.find((c) => c.id === transaction.categoryId);

  return (
    <FormDialog
      trigger="Ubah"
      triggerLabel={`Ubah ${transaction.code}`}
      triggerClassName={ROW_ACTION}
      title={`Ubah transaksi ${transaction.code}`}
      action={saveCash}
    >
      <input type="hidden" name="id" value={transaction.id} />
      <TextField label="Tanggal" name="date" type="date" defaultValue={transaction.date} required />
      <SelectField
        label="Kategori"
        name="categoryId"
        defaultValue={transaction.categoryId}
        groups={[
          { label: "Uang masuk", options: optionsOf("income") },
          { label: "Uang keluar", options: optionsOf("expense") },
        ]}
      />
      {category && category.type !== transaction.type && (
        <label className="flex items-start gap-2">
          <input type="checkbox" name="fixType" value="yes" className="mt-0.5 size-4 accent-accent" />
          <span>
            Ubah menjadi {category.type === "expense" ? "uang keluar" : "uang masuk"}
            <span className="block text-xs text-muted">Sekarang tercatat sebagai {transaction.type === "income" ? "uang masuk" : "uang keluar"}. Saldo ikut berubah.</span>
          </span>
        </label>
      )}
      <SelectField
        label="Rekening"
        name="walletId"
        defaultValue={transaction.walletId}
        options={usable.map((w) => ({ value: w.id, label: w.name }))}
      />
      <TextField label="Keterangan" name="description" defaultValue={transaction.description} maxLength={300} required />
      <div className="grid grid-cols-[1fr_2fr] gap-3">
        <TextField
          label="Qty"
          name="qty"
          defaultValue={formatDecimalInput(transaction.qty)}
          inputMode="decimal"
        />
        <TextField
          label="Nominal (Rp)"
          name="amount"
          defaultValue={formatNumber(transaction.amount)}
          placeholder="250.000"
          required
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Penerima / pengirim" name="payee" defaultValue={transaction.payee} maxLength={100} placeholder="Boleh kosong" />
        <TextField label="Nomor bukti" name="reference" defaultValue={transaction.reference} maxLength={100} placeholder="Boleh kosong" />
      </div>
      <TextField label="Catatan" name="note" defaultValue={transaction.note} maxLength={300} placeholder="Boleh kosong" />
      <PayoutFields accounts={accounts} transaction={transaction} />
    </FormDialog>
  );
}

/** Dari mana uangnya. Uang keluar tidak punya isian ini. */
function PayoutFields({ accounts, transaction: t }: { accounts: TiktokAccount[]; transaction: CashTransaction }) {
  if (t.type === "expense") {
    return ["payoutKind", "payoutMonth", "payoutAccountId", "payoutGross", "payoutUsd"].map((name) => <input key={name} type="hidden" name={name} value="" />);
  }
  return (
    <fieldset className="space-y-3 border-t border-line pt-3">
      <legend className="sr-only">Asal uang</legend>
      <div className="grid grid-cols-2 gap-3">
        <SelectField
          label="Jenis uang masuk"
          name="payoutKind"
          defaultValue={t.payoutKind ?? ""}
          placeholder="Lainnya"
          required={false}
          options={PAYOUT_KINDS.map((kind) => ({ value: kind, label: PAYOUT_LABELS[kind] }))}
        />
        <TextField label="Untuk live bulan" name="payoutMonth" type="month" defaultValue={t.payoutMonth ?? t.date.slice(0, 7)} />
      </div>
      <SelectField
        label="Dari akun"
        name="payoutAccountId"
        defaultValue={t.payoutAccountId ?? ""}
        placeholder="Belum dipilih"
        required={false}
        options={accounts.map((a) => ({ value: a.id, label: `@${a.username}` }))}
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Sebelum potongan (Rp)" name="payoutGross" defaultValue={t.payoutGross ? formatNumber(t.payoutGross) : ""} placeholder="Boleh kosong" />
        <TextField label="USD yang cair" name="payoutUsd" defaultValue={t.payoutUsd ? formatDecimalInput(t.payoutUsd) : ""} inputMode="decimal" placeholder="Boleh kosong" />
      </div>
      <p className="text-[13px] text-muted">Kalau jenisnya Lainnya, isian di bawahnya tidak disimpan. Pendapatan agency tidak punya akun, karena cair sekaligus.</p>
    </fieldset>
  );
}
