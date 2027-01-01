import { SelectField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { saveStaff } from "@/data/staff-actions";
import { DIVISIONS, divisionLabel, PAY_TYPES, type Staff } from "@/domain/staff";
import { formatNumber, PAY_TYPE_LABELS } from "@/lib/format";

/** `staff` kosong berarti menambah karyawan baru. */
export function StaffDialog({ staff }: { staff?: Staff }) {
  return (
    <FormDialog
      trigger={staff ? "Ubah" : "Tambah karyawan"}
      triggerLabel={staff && `Ubah ${staff.name}`}
      primary={!staff}
      title={staff ? `Ubah ${staff.name}` : "Tambah karyawan"}
      action={saveStaff}
    >
      <input type="hidden" name="id" value={staff?.id ?? ""} />
      <TextField label="Nama" name="name" defaultValue={staff?.name} maxLength={60} required />
      <SelectField
        label="Divisi"
        name="division"
        defaultValue={staff?.division ?? ""}
        placeholder="Pilih divisi"
        options={DIVISIONS.map((value) => ({ value, label: divisionLabel(value) }))}
      />
      <TextField label="Jabatan" name="position" defaultValue={staff?.position} maxLength={60} placeholder="Editor, kameramen, desainer" />
      <SelectField
        label="Cara digaji"
        name="payType"
        defaultValue={staff?.payType ?? ""}
        placeholder="Pilih cara digaji"
        options={PAY_TYPES.map((type) => ({ value: type, label: PAY_TYPE_LABELS[type] }))}
      />
      <TextField
        label="Gaji per bulan atau per hari (Rp)"
        name="rate"
        defaultValue={staff?.rate ? formatNumber(staff.rate) : ""}
        inputMode="numeric"
        placeholder="Kosongkan kalau per proyek"
      />
      {staff ? (
        <SelectField
          label="Status"
          name="status"
          defaultValue={staff.status}
          options={[
            { value: "AKTIF", label: "Aktif" },
            { value: "NONAKTIF", label: "Nonaktif" },
          ]}
        />
      ) : (
        <input type="hidden" name="status" value="AKTIF" />
      )}
      <p className="text-[13px] text-muted">
        {staff ? "Perubahan gaji berlaku untuk semua slip yang belum dibayar." : "Nilai proyek diisi tiap bulan di slipnya."}
      </p>
    </FormDialog>
  );
}
