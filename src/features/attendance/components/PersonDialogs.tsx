import { SelectField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { addPerson, removePerson } from "@/data/people-actions";
import { HOST_TYPES } from "@/domain/roster";
import { DIVISIONS, divisionLabel, HOST_DIVISION, PAY_TYPES } from "@/domain/staff";
import { formatLabel, PAY_TYPE_LABELS } from "@/lib/format";
import type { SchedulePerson } from "./ScheduleForm";

/** Selain owner hanya bisa menambah host, karena data karyawan berisi gaji. */
export function AddPersonDialog({ canAddStaff, className }: { canAddStaff: boolean; className: string }) {
  const divisions = [{ value: HOST_DIVISION, label: HOST_DIVISION }, ...(canAddStaff ? DIVISIONS.map((value) => ({ value, label: divisionLabel(value) })) : [])];
  return (
    <FormDialog trigger="Tambah orang" triggerClassName={className} title="Tambah orang" action={addPerson} submitLabel="Tambah">
      <div className="group space-y-3">
        <TextField label="Nama" name="name" maxLength={60} required autoFocus />
        <SelectField label="Posisi" name="division" defaultValue={HOST_DIVISION} options={divisions} />
        <div className="hidden group-has-[option[value=Host]:checked]:block">
          <SelectField label="Tipe host" name="type" defaultValue="TRAINING" options={HOST_TYPES.map((value) => ({ value, label: formatLabel(value) }))} />
        </div>
        {canAddStaff && (
          <div className="space-y-3 group-has-[option[value=Host]:checked]:hidden">
            <SelectField label="Cara digaji" name="payType" defaultValue="" required={false} placeholder="Pilih cara digaji" options={PAY_TYPES.map((value) => ({ value, label: PAY_TYPE_LABELS[value] }))} />
            <TextField label="Gaji per bulan atau per hari (Rp)" name="rate" inputMode="numeric" placeholder="Kosongkan kalau per proyek" />
          </div>
        )}
      </div>
    </FormDialog>
  );
}

export function RemovePersonDialog({ person: { kind, personId, name }, today }: { person: SchedulePerson; today: string }) {
  return (
    <FormDialog
      trigger="×"
      triggerLabel={`Hapus ${name} dari jadwal`}
      triggerClassName="cursor-pointer rounded px-1 text-base leading-none text-muted hover:text-danger focus-visible:opacity-100 md:opacity-0 md:group-hover/row:opacity-100"
      title={`Hapus ${name} dari jadwal?`}
      action={removePerson}
      submitLabel="Hapus"
    >
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="personId" value={personId} />
      <TextField label="Hari kerja terakhir" name="lastDay" type="date" defaultValue={today} max={today} required />
      <p className="text-[13px] text-muted">Jadwal setelah tanggal itu dikosongkan. Absensi, live, dan gaji lamanya tetap ada. Kalau masuk lagi, pakai Tambah orang dengan nama yang sama.</p>
      {kind === "staff" && <p className="text-[13px] font-medium text-warn">Kalau gaji terakhirnya belum dibuat, simpan dulu slipnya di Gaji. Yang sudah keluar tanpa slip tidak muncul di sana.</p>}
    </FormDialog>
  );
}
