import { SelectField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { saveDebt } from "@/data/debt-actions";
import { debtCategories, principalType } from "@/domain/debt";
import type { Staff } from "@/domain/staff";
import type { CashCategory, Debt, DebtKind, Host, Wallet } from "@/domain/types";
import { DEBT_LABELS, formatNumber } from "@/lib/format";
import { MissingCategory } from "./MissingCategory";

interface DebtDialogProps {
  kind: DebtKind;
  hosts: Host[];
  staff: Staff[];
  wallets: Wallet[];
  categories: CashCategory[];
  today: string;
  /** Kosong berarti menambah tagihan baru. */
  debt?: Debt;
}

export function DebtDialog({ kind, hosts, staff, wallets, categories, today, debt }: DebtDialogProps) {
  const label = DEBT_LABELS[kind];
  const isAdvance = kind === "advance";
  const borrower = debt?.hostId ? `host:${debt.hostId}` : debt?.staffId ? `staff:${debt.staffId}` : "";
  // Yang nonaktif hanya muncul kalau kasbon ini memang miliknya.
  const optionsOf = (type: "host" | "staff", people: (Host | Staff)[]) =>
    people.map((p) => ({ value: `${type}:${p.id}`, label: p.name, status: p.status })).filter((p) => p.status === "AKTIF" || p.value === borrower);
  return (
    <FormDialog
      trigger={debt ? "Ubah" : `Tambah ${label.toLowerCase()}`}
      triggerLabel={debt && `Ubah ${debt.code}`}
      secondary={!debt}
      title={debt ? `Ubah ${label.toLowerCase()} ${debt.code}` : `Tambah ${label.toLowerCase()}`}
      action={saveDebt}
    >
      <input type="hidden" name="id" value={debt?.id ?? ""} />
      <input type="hidden" name="kind" value={kind} />
      {isAdvance ? (
        <SelectField
          label="Host atau karyawan"
          name="person"
          defaultValue={borrower}
          placeholder="Bukan keduanya"
          required={false}
          groups={[
            { label: "Host", options: optionsOf("host", hosts) },
            { label: "Karyawan", options: optionsOf("staff", staff) },
          ]}
        />
      ) : (
        <input type="hidden" name="person" value="" />
      )}
      <TextField
        label={isAdvance ? "Nama, kalau orang lain" : "Nama"}
        name="party"
        defaultValue={debt?.party}
        maxLength={100}
        placeholder={isAdvance ? "Boleh kosong" : "Brand atau vendor"}
        required={!isAdvance}
      />
      <TextField label="Jumlah (Rp)" name="amount" defaultValue={debt && formatNumber(debt.amount)} placeholder="1.000.000" inputMode="numeric" required />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Tanggal" name="date" type="date" defaultValue={debt?.date ?? today} required />
        <TextField label="Jatuh tempo" name="dueDate" type="date" defaultValue={debt?.dueDate ?? ""} />
      </div>
      <TextField label="Catatan" name="note" defaultValue={debt?.note} maxLength={300} placeholder="Boleh kosong" />
      {isAdvance && !debt ? (
        <DisbursementFields wallets={wallets} categories={debtCategories(categories, kind, principalType(kind))} />
      ) : (
        <>
          <input type="hidden" name="walletId" value="" />
          <input type="hidden" name="categoryId" value="" />
        </>
      )}
      {debt ? (
        <SelectField
          label="Status"
          name="status"
          defaultValue={debt.status}
          options={[
            { value: "AKTIF", label: "Aktif" },
            { value: "BATAL", label: "Batal, salah catat" },
          ]}
        />
      ) : (
        <input type="hidden" name="status" value="AKTIF" />
      )}
      {!isAdvance && !debt && <p className="text-[13px] text-muted">Belum mengubah saldo. Kas baru tercatat saat dibayar.</p>}
    </FormDialog>
  );
}

function DisbursementFields({ wallets, categories }: { wallets: Wallet[]; categories: CashCategory[] }) {
  return (
    <>
      <SelectField
        label="Uangnya diambil dari"
        name="walletId"
        defaultValue=""
        placeholder="Sudah tercatat di Kas"
        required={false}
        options={wallets.filter((w) => w.status === "AKTIF").map((w) => ({ value: w.id, label: w.name }))}
      />
      <SelectField
        label="Kategori uang keluar"
        name="categoryId"
        defaultValue={categories.length === 1 ? (categories[0]?.id ?? "") : ""}
        placeholder="Pilih kategori"
        required={false}
        options={categories.map((c) => ({ value: c.id, label: c.name }))}
      />
      {categories.length === 0 && <MissingCategory purpose="kasbon" type="uang keluar" />}
    </>
  );
}
