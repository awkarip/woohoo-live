import { SelectField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { saveAccount, saveHost } from "@/data/roster-actions";
import { EDITABLE_STATUSES, HOST_TYPES } from "@/domain/roster";
import { formatLabel } from "@/lib/format";
import type { RosterRow } from "./RosterTable";

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: formatLabel(value) }));
const isEditable = (status: string) => EDITABLE_STATUSES.some((editable) => editable === status);

/** Form tambah kalau `row` kosong, form ubah kalau diisi. */
export function RosterDialog({ kind, row }: { kind: "host" | "account"; row?: RosterRow }) {
  const isHost = kind === "host";
  const noun = isHost ? "host" : "akun";
  const status = row?.status ?? "AKTIF";

  return (
    <FormDialog
      trigger={row ? "Ubah" : `Tambah ${noun}`}
      triggerLabel={row && `Ubah ${row.name}`}
      primary={!row}
      title={row ? `Ubah ${noun} ${row.code}` : `Tambah ${noun}`}
      action={isHost ? saveHost : saveAccount}
    >
      <input type="hidden" name="id" value={row?.id ?? ""} />
      <TextField
        label={isHost ? "Nama" : "Username TikTok"}
        name="name"
        defaultValue={row?.name}
        placeholder={isHost ? undefined : "contoh.live"}
        maxLength={80}
        required
        autoFocus
        autoCapitalize={isHost ? "characters" : "none"}
        spellCheck={false}
      />
      {isHost && <SelectField label="Tipe" name="type" defaultValue={row?.type ?? "TRAINING"} options={toOptions(HOST_TYPES)} />}
      <SelectField
        label="Status"
        name="status"
        defaultValue={isEditable(status) ? status : ""}
        options={toOptions(EDITABLE_STATUSES)}
        placeholder={isEditable(status) ? undefined : "Pilih status"}
      />
      <TextField label="Catatan" name="note" defaultValue={row?.note} maxLength={300} placeholder="Boleh kosong" />
      <p className="text-[13px] text-muted">
        {isHost
          ? "Host nonaktif tidak muncul lagi di Input Live. Riwayatnya tetap ada di rekap."
          : "Akun nonaktif tidak bisa dipilih untuk sesi baru. Riwayatnya tetap ada di rekap."}
      </p>
    </FormDialog>
  );
}
