import { SelectField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { saveDayStatus } from "@/data/attendance-actions";
import { DAY_MARKS, type AttendancePerson, type AttendanceRow } from "@/domain/attendance";
import { formatDate, formatLabel, formatMinutes } from "@/lib/format";

const time = (minutes: number | null | undefined) => (minutes === null || minutes === undefined ? "" : formatMinutes(minutes));
const PRESENT = [
  { value: "AUTO", label: "Otomatis dari mesin" },
  { value: "HADIR", label: "Hadir, jamnya diisi sendiri" },
];
const ABSENT = DAY_MARKS.map((value) => ({ value, label: formatLabel(value) }));

export function CorrectionDialog({ person, date, row }: { person: AttendancePerson; date: string; row?: AttendanceRow }) {
  const current = row ? "HADIR" : (DAY_MARKS.find((m) => m === person.statuses.get(date)) ?? "AUTO");
  return (
    <FormDialog trigger="Ubah" triggerLabel={`Ubah ${person.name}`} title={`${person.name}, ${formatDate(date)}`} action={saveDayStatus}>
      <input type="hidden" name="person" value={`${person.kind}:${person.personId}`} />
      <input type="hidden" name="date" value={date} />
      <div className="group space-y-4">
        {/* Yang ada scannya selalu dihitung hadir, jadi status lain tidak ditawarkan. */}
        <SelectField label="Status" name="status" defaultValue={current} options={row?.hasScan ? PRESENT : [...PRESENT, ...ABSENT]} />
        <div className="hidden space-y-4 group-has-[option[value=HADIR]:checked]:block">
          <TextField label="Jam masuk" name="checkIn" defaultValue={time(row?.inMin)} placeholder="Contoh 8:05" maxLength={5} />
          <TextField label="Jam pulang" name="checkOut" defaultValue={time(row?.outMin)} placeholder="Boleh kosong" maxLength={5} />
          <TextField label="Alasan" name="reason" defaultValue={row?.correction ?? ""} placeholder="Misalnya lupa scan pulang" maxLength={200} />
        </div>
      </div>
      <p className="text-[13px] whitespace-normal text-muted">
        {row?.hasScan ? "Ada scan di tanggal ini, jadi dihitung hadir. Jam asli dari mesin tetap tersimpan." : "Kalau nanti ada scan di tanggal ini, orangnya dihitung hadir."}
      </p>
    </FormDialog>
  );
}
