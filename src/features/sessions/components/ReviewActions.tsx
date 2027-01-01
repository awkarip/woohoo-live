import { TextAreaField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { approveReport, rejectReport } from "@/data/report-actions";
import type { ReportEffect } from "@/domain/live-report";

const EFFECTS: Record<ReportEffect, string> = {
  new: "Angkanya masuk ke Input Live. Denda telat dihitung dari jam di bawah ini.",
  add: "Host ini sudah punya laporan lain hari itu, jadi angkanya ditambahkan.",
  keep: "Data live host ini sudah diisi manual di Input Live, jadi angkanya tidak akan diubah.",
};

interface ReviewActionsProps {
  id: string;
  hostName: string;
  effect: ReportEffect;
  schedule: string;
  checkIn: string;
}

export function ReviewActions({ id, hostName, effect, schedule, checkIn }: ReviewActionsProps) {
  return (
    <div className="mt-4 flex items-center gap-3">
      <FormDialog primary trigger="Setujui" title={`Setujui laporan ${hostName}`} submitLabel="Setujui" action={approveReport}>
        <input type="hidden" name="id" value={id} />
        <p className="text-muted">{EFFECTS[effect]}</p>
        {effect === "new" && (
          <>
            <TextField label="Jadwal" name="schedule" placeholder="6:10" defaultValue={schedule} />
            <TextField label="Jam masuk" name="checkIn" placeholder="6:10" defaultValue={checkIn} required />
            {!checkIn && <p className="text-[13px] text-warn">Tidak ada scan dari mesin absensi, jadi isi jam datangnya, bukan jam mulai live.</p>}
          </>
        )}
      </FormDialog>
      <FormDialog secondary trigger="Tolak" title={`Tolak laporan ${hostName}`} submitLabel="Tolak" action={rejectReport}>
        <input type="hidden" name="id" value={id} />
        <TextAreaField label="Alasan, dibaca oleh host" name="note" rows={3} maxLength={300} required />
      </FormDialog>
    </div>
  );
}
