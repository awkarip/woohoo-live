"use client";

import { TextAreaField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { saveCompany, saveShifts } from "@/data/company-actions";
import { MAX_SHIFTS, type Company, type Shift } from "@/domain/company";
import { formatMinutes } from "@/lib/format";

export function CompanyDialog({ name, company }: { name: string; company: Company }) {
  return (
    <FormDialog trigger="Ubah" triggerLabel="Ubah profil perusahaan" title="Profil perusahaan" action={saveCompany}>
      <TextField label="Nama perusahaan" name="name" defaultValue={name} maxLength={80} required />
      <TextAreaField label="Alamat" name="address" defaultValue={company.address} maxLength={300} rows={3} />
      <TextField label="Yang menyetujui slip gaji" name="approver" defaultValue={company.approver} maxLength={60} placeholder="Kosongkan kalau pakai nama perusahaan" />
    </FormDialog>
  );
}

const INPUT = "min-h-10 w-full min-w-0 rounded-lg border border-field bg-card px-3 text-base";

export function ShiftsDialog({ shifts }: { shifts: Shift[] }) {
  return (
    <FormDialog trigger={shifts.length > 0 ? "Ubah" : "Isi jam"} triggerLabel="Ubah pilihan jam masuk" secondary={shifts.length === 0} title="Pilihan jam masuk" action={saveShifts}>
      <p className="text-muted">Jamnya ditulis seperti 9 atau 18:30. Kosongkan barisnya untuk menghapus.</p>
      <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
        <span className="font-medium text-muted">Nama shift</span>
        <span className="font-medium text-muted">Jam masuk</span>
        {Array.from({ length: MAX_SHIFTS }, (_, i) => (
          <div key={i} className="contents">
            <input type="text" autoComplete="off" name="shiftName" aria-label={`Nama shift ${i + 1}`} defaultValue={shifts[i]?.name} placeholder={i === 0 ? "Contoh: Pagi" : undefined} maxLength={20} className={INPUT} />
            <input type="text" autoComplete="off" name="shiftStart" aria-label={`Jam masuk shift ${i + 1}`} defaultValue={shifts[i] && formatMinutes(shifts[i].startMin)} maxLength={5} className={INPUT} />
          </div>
        ))}
      </div>
    </FormDialog>
  );
}
