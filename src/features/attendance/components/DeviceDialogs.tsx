import { SelectField, TextAreaField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { importScans, pullScans, saveDevice } from "@/data/attendance-actions";
import { type AttendanceDevice } from "@/domain/attendance";
import { shiftDate } from "@/domain/calendar";

const STATUSES = [
  { value: "AKTIF", label: "Aktif" },
  { value: "NONAKTIF", label: "Nonaktif" },
];
const RENEW = [
  { value: "", label: "Tetap pakai yang sekarang" },
  { value: "yes", label: "Buat alamat baru, yang lama mati" },
];

/** `device` kosong berarti menambah mesin baru. */
export function DeviceDialog({ device }: { device?: AttendanceDevice }) {
  return (
    <FormDialog
      trigger={device ? "Ubah" : "Tambah mesin"}
      triggerLabel={device && `Ubah ${device.name}`}
      secondary={!device}
      title={device ? `Ubah ${device.name}` : "Tambah mesin"}
      action={saveDevice}
    >
      <input type="hidden" name="id" value={device?.id ?? ""} />
      <TextField label="Nama mesin" name="name" defaultValue={device?.name} maxLength={60} placeholder="Contoh: Mesin pintu depan" required />
      <TextField label="Cloud ID" name="cloudId" defaultValue={device?.cloudId} maxLength={64} autoCapitalize="none" required />
      {device ? (
        <>
          <SelectField label="Status" name="status" defaultValue={device.status} options={STATUSES} />
          <SelectField label="Alamat webhook" name="renewKey" defaultValue="" options={RENEW} required={false} />
        </>
      ) : (
        <>
          <input type="hidden" name="status" value="AKTIF" />
          <input type="hidden" name="renewKey" value="" />
        </>
      )}
    </FormDialog>
  );
}

export function PullDialog({ device, today }: { device: AttendanceDevice; today: string }) {
  return (
    <FormDialog trigger="Tarik data" triggerLabel={`Tarik data ${device.name}`} title={`Tarik data ${device.name}`} action={pullScans} submitLabel="Tarik">
      <input type="hidden" name="deviceId" value={device.id} />
      <TextField label="Dari" name="from" type="date" defaultValue={shiftDate(today, -1)} max={today} required />
      <TextField label="Sampai" name="to" type="date" defaultValue={today} max={today} required />
      <p className="text-[13px] text-muted">Paling banyak 31 hari sekali tarik, dan paling lama 60 hari ke belakang.</p>
    </FormDialog>
  );
}

export function ImportDialog() {
  return (
    <FormDialog trigger="Tempel data" secondary title="Tempel data absensi" action={importScans} submitLabel="Masukkan">
      <TextAreaField label="Isi file" name="table" rows={9} placeholder={"5\t31/12/2026\t08:05\t17:10\n6\t31/12/2026\t09:00\t18:02"} required />
      <p className="text-[13px] text-muted">Salin dari Excel. Kolom pertama harus PIN, lalu tanggal (hari/bulan/tahun) dan jam scan.</p>
    </FormDialog>
  );
}
