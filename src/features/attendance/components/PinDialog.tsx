import { SelectField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { savePin } from "@/data/attendance-actions";
import type { AttendancePin, PersonRef } from "@/domain/attendance";
import { formatMinutes } from "@/lib/format";

export interface PersonOption extends PersonRef {
  name: string;
  isActive: boolean;
}

interface PinDialogProps {
  /** Kosong berarti PIN diketik sendiri. */
  pin?: string;
  current?: AttendancePin;
  people: PersonOption[];
}

export function PinDialog({ pin, current, people }: PinDialogProps) {
  const group = (kind: PersonOption["kind"], label: string) => ({
    label,
    options: people.filter((p) => p.kind === kind).map((p) => ({ value: `${kind}:${p.personId}`, label: p.name })),
  });
  return (
    <FormDialog
      trigger={current ? "Ubah" : pin ? "Pilih orang" : "Tambah PIN"}
      triggerLabel={pin && `${current ? "Ubah" : "Pilih orang untuk"} PIN ${pin}`}
      secondary={!pin}
      title={pin ? `PIN ${pin}` : "Tambah PIN"}
      action={savePin}
    >
      {pin ? <input type="hidden" name="pin" value={pin} /> : <TextField label="PIN di mesin" name="pin" inputMode="numeric" maxLength={32} required />}
      <SelectField
        label="Orang"
        name="person"
        defaultValue={current ? `${current.kind}:${current.personId}` : ""}
        placeholder={current ? "Lepas PIN ini" : "Pilih orang"}
        required={!current}
        groups={[group("host", "Host"), group("staff", "Karyawan")].filter((g) => g.options.length > 0)}
      />
      <TextField
        label="Jadwal masuk biasa"
        name="schedule"
        defaultValue={current?.scheduleMin === null || !current ? "" : formatMinutes(current.scheduleMin)}
        placeholder="Contoh 9:00"
        maxLength={5}
      />
      <p className="text-[13px] text-muted">Boleh kosong. Dipakai kalau hari itu belum diisi di halaman Jadwal.</p>
    </FormDialog>
  );
}
