import { SelectField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { saveInvestor } from "@/data/investor-actions";
import type { Investor } from "@/domain/investor";

/** `investor` kosong berarti menambah investor baru. */
export function InvestorDialog({ investor }: { investor?: Investor }) {
  return (
    <FormDialog
      trigger={investor ? "Ubah" : "Tambah investor"}
      triggerLabel={investor && `Ubah ${investor.name}`}
      secondary={!investor}
      title={investor ? `Ubah ${investor.name}` : "Tambah investor"}
      action={saveInvestor}
    >
      <input type="hidden" name="id" value={investor?.id ?? ""} />
      <TextField label="Nama" name="name" defaultValue={investor?.name} maxLength={60} required />
      <TextField label="Catatan" name="note" defaultValue={investor?.note} maxLength={300} placeholder="Boleh kosong, misalnya isi kesepakatan" />
      {investor ? (
        <SelectField
          label="Status"
          name="status"
          defaultValue={investor.status}
          options={[
            { value: "AKTIF", label: "Aktif" },
            { value: "NONAKTIF", label: "Nonaktif" },
          ]}
        />
      ) : (
        <input type="hidden" name="status" value="AKTIF" />
      )}
    </FormDialog>
  );
}
