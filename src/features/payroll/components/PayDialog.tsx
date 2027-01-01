import { SelectField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { payPayslip } from "@/data/payroll-actions";
import { payAgent, payCreator } from "@/data/partner-actions";
import { payStaffPayslip } from "@/data/staff-actions";
import { todayInJakarta } from "@/domain/calendar";
import { debtCategories } from "@/domain/debt";
import { salaryCategories } from "@/domain/payroll";
import type { CashCategory, Wallet } from "@/domain/types";
import { formatRupiah } from "@/lib/format";

/** Tiap jenis penerima dihitung ulang dengan caranya sendiri di server. */
const KINDS = {
  host: { action: payPayslip, noun: "gaji" },
  staff: { action: payStaffPayslip, noun: "gaji" },
  creator: { action: payCreator, noun: "bonus" },
  agent: { action: payAgent, noun: "agen" },
} as const;

interface PayDialogProps {
  kind: keyof typeof KINDS;
  person: { id: string; name: string };
  amounts: { net: number; advance: number };
  month: string;
  wallets: Wallet[];
  categories: CashCategory[];
}

/** Kategori diisi otomatis hanya kalau pilihannya satu, supaya tidak salah masuk. */
function CategoryField({ label, name, categories }: { label: string; name: string; categories: CashCategory[] }) {
  return (
    <>
      <SelectField
        label={label}
        name={name}
        defaultValue={categories.length === 1 ? (categories[0]?.id ?? "") : ""}
        placeholder="Pilih kategori"
        options={categories.map((c) => ({ value: c.id, label: c.name }))}
      />
      {categories.length === 0 && (
        <p className="text-[13px] text-warn">Kategorinya belum ada. Buat dulu di Pengaturan, dan pilih &quot;Hanya owner&quot;.</p>
      )}
    </>
  );
}

export function PayDialog({ kind, person, amounts, month, wallets, categories }: PayDialogProps) {
  const { action, noun } = KINDS[kind];
  return (
    <FormDialog
      trigger="Catat pembayaran"
      primary
      title={`Bayar ${noun} ${person.name}`}
      action={action}
    >
      <input type="hidden" name="personId" value={person.id} />
      <input type="hidden" name="month" value={month} />
      <input type="hidden" name="net" value={amounts.net} />
      <p className="text-[22px] font-bold">{formatRupiah(amounts.net)}</p>
      <TextField label="Tanggal bayar" name="date" type="date" defaultValue={todayInJakarta()} required />
      <SelectField
        label="Dibayar dari rekening"
        name="walletId"
        defaultValue=""
        placeholder="Pilih rekening"
        options={wallets.filter((w) => w.status === "AKTIF").map((w) => ({ value: w.id, label: w.name }))}
      />
      <CategoryField label="Kategori uang keluar" name="categoryId" categories={salaryCategories(categories)} />
      {amounts.advance > 0 ? (
        <CategoryField label="Kategori pelunasan kasbon" name="repayCategoryId" categories={debtCategories(categories, "advance", "income")} />
      ) : (
        <input type="hidden" name="repayCategoryId" value="" />
      )}
      <p className="text-[13px] text-muted">
        Ini hanya mencatat ke Kas, uangnya tetap ditransfer sendiri. Setelah disimpan, slipnya terkunci. Kalau ini sudah pernah dicatat di Kas,
        jangan dicatat lagi.
      </p>
    </FormDialog>
  );
}
