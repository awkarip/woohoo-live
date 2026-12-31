import { SelectField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { updateSession } from "@/data/session-actions";
import { sessionToDraft } from "@/domain/session-draft";
import { SESSION_STATUSES, type LiveSession } from "@/domain/types";
import { formatDate, formatLabel } from "@/lib/format";

export interface AccountOption {
  id: string;
  username: string;
  isActive: boolean;
}

interface EditSessionProps {
  session: LiveSession;
  hostName: string;
  accounts: AccountOption[];
}

const STATUS_OPTIONS = SESSION_STATUSES.map((value) => ({ value, label: formatLabel(value) }));

/** Akun nonaktif hanya muncul kalau memang sedang dipakai sesi ini. */
export const accountOptions = (accounts: AccountOption[], current: string) =>
  accounts.filter((a) => a.isActive || a.id === current).map((a) => ({ value: a.id, label: a.username }));

export function EditSession({ session, hostName, accounts }: EditSessionProps) {
  const draft = sessionToDraft(session);
  return (
    <FormDialog
      trigger="Ubah"
      triggerLabel={`Ubah ${hostName}`}
      title={`${hostName}, ${formatDate(session.date)}`}
      action={updateSession}
    >
      <input type="hidden" name="id" value={session.id} />
      <input type="hidden" name="date" value={session.date} />
      <SelectField
        label="Status"
        name="status"
        defaultValue={draft.status}
        options={STATUS_OPTIONS}
        placeholder={draft.status ? undefined : "Pilih status"}
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Jadwal" name="schedule" defaultValue={draft.schedule} placeholder="6:10" />
        <TextField label="Jam masuk" name="checkIn" defaultValue={draft.checkIn} placeholder="6:10" />
      </div>
      {([1, 2] as const).map((slot) => (
        <fieldset key={slot} className="grid grid-cols-2 gap-3 border-t border-line pt-3">
          <legend className="sr-only">Akun {slot}</legend>
          <div className="col-span-2">
            <SelectField
              label={slot === 1 ? "Akun" : "Akun 2 (jika ada)"}
              name={`account${slot}`}
              defaultValue={draft[`account${slot}`]}
              options={accountOptions(accounts, draft[`account${slot}`])}
              placeholder={slot === 1 ? "Pilih akun" : "Tidak ada"}
              required={false}
            />
          </div>
          <TextField label="Durasi" name={`duration${slot}`} defaultValue={draft[`duration${slot}`]} placeholder="8:05" />
          <TextField label="Koin" name={`coins${slot}`} defaultValue={draft[`coins${slot}`]} inputMode="numeric" />
          <TextField label="Pelanggaran" name={`violation${slot}`} defaultValue={draft[`violation${slot}`]} placeholder="39,5%" />
          <TextField label="USD" name={`usd${slot}`} defaultValue={draft[`usd${slot}`]} inputMode="decimal" placeholder="13,67" />
        </fieldset>
      ))}
      <TextField label="Keterangan" name="note" defaultValue={draft.note} maxLength={300} />
    </FormDialog>
  );
}
