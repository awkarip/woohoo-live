import { SelectField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { saveCash } from "@/data/finance-actions";
import { todayInJakarta } from "@/domain/calendar";
import type { CashCategory, CashTransaction, PayoutKind, TiktokAccount, Wallet } from "@/domain/types";
import { formatDecimalInput, formatMonth, formatNumber } from "@/lib/format";

export interface PayoutDialogProps {
  categories: CashCategory[];
  wallets: Wallet[];
  accounts: TiktokAccount[];
  liveMonth: string;
  kind: PayoutKind;
  /** Kosong berarti mencatat pencairan baru. */
  payout?: CashTransaction;
}

const TEXTS: Record<PayoutKind, { trigger: string; title: string; month: string; description: string }> = {
  gift: { trigger: "Catat tarik koin", title: "Tarik koin dari akun", month: "Bulan live", description: "Tarik koin" },
  sosbuzz: { trigger: "Catat Saweria", title: "Catat uang Saweria (sosbuzz)", month: "Bulan live", description: "Tarik Saweria" },
  commission: { trigger: "Catat pendapatan agency", title: "Pendapatan agency", month: "Untuk bulan", description: "Pendapatan agency" },
};

/** Pencairan disimpan sebagai kas masuk biasa, jadi memakai aksi yang sama dengan halaman Kas. */
export function PayoutDialog({ categories, wallets, accounts, liveMonth, kind, payout }: PayoutDialogProps) {
  const texts = TEXTS[kind];
  const income = categories.filter((c) => c.type === "income" && (c.inProfitLoss || c.id === payout?.categoryId));
  const usable = wallets.filter((w) => w.status === "AKTIF" || w.id === payout?.walletId);
  // Akun nonaktif tetap bisa dipilih, karena saldo lamanya mungkin baru ditarik sekarang.
  const accountOptions = accounts.map((a) => ({ value: a.id, label: `@${a.username}${a.status === "NONAKTIF" ? " (nonaktif)" : ""}` }));
  return (
    <FormDialog
      trigger={payout ? "Ubah" : texts.trigger}
      triggerLabel={payout && `Ubah ${payout.code}`}
      secondary={!payout}
      title={payout ? `Ubah ${payout.code}` : texts.title}
      action={saveCash}
    >
      <input type="hidden" name="id" value={payout?.id ?? ""} />
      <input type="hidden" name="qty" value={formatDecimalInput(payout?.qty ?? 1)} />
      <input type="hidden" name="payee" value={payout?.payee ?? "TikTok"} />
      <input type="hidden" name="note" value={payout?.note ?? ""} />
      <input type="hidden" name="payoutKind" value={kind} />
      {kind === "commission" ? (
        <input type="hidden" name="payoutAccountId" value="" />
      ) : (
        <SelectField label="Akun" name="payoutAccountId" defaultValue={payout?.payoutAccountId ?? ""} placeholder="Pilih akun" required={kind === "gift"} options={accountOptions} />
      )}
      <div className="grid grid-cols-2 gap-3">
        <TextField label={texts.month} name="payoutMonth" type="month" defaultValue={payout?.payoutMonth ?? liveMonth} required />
        <TextField label="Tanggal uang masuk" name="date" type="date" defaultValue={payout?.date ?? todayInJakarta()} required />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Uang diterima (Rp)"
          name="amount"
          defaultValue={payout && formatNumber(payout.amount)}
          placeholder="15.000.000"
          inputMode="numeric"
          required
        />
        <TextField
          label="Sebelum potongan (Rp)"
          name="payoutGross"
          defaultValue={payout?.payoutGross ? formatNumber(payout.payoutGross) : ""}
          placeholder="Boleh kosong"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="USD yang cair"
          name="payoutUsd"
          defaultValue={payout?.payoutUsd ? formatDecimalInput(payout.payoutUsd) : ""}
          placeholder="Boleh kosong"
          inputMode="decimal"
        />
        <TextField label="Nomor bukti" name="reference" defaultValue={payout?.reference} maxLength={100} placeholder="Boleh kosong" />
      </div>
      <SelectField
        label="Kategori"
        name="categoryId"
        defaultValue={payout?.categoryId ?? (income.length === 1 ? (income[0]?.id ?? "") : "")}
        placeholder="Pilih kategori"
        options={income.map((c) => ({ value: c.id, label: c.name }))}
      />
      <SelectField
        label="Masuk ke rekening"
        name="walletId"
        defaultValue={payout?.walletId ?? ""}
        placeholder="Pilih rekening"
        options={usable.map((w) => ({ value: w.id, label: w.name }))}
      />
      <TextField
        label="Keterangan"
        name="description"
        defaultValue={payout?.description ?? `${texts.description} ${formatMonth(liveMonth)}`}
        maxLength={300}
        required
      />
      <p className="text-[13px] text-muted">Otomatis tercatat di Kas, jadi jangan dicatat lagi di sana.</p>
    </FormDialog>
  );
}
