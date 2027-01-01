import { SelectField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { createLogin, saveLogin } from "@/data/access-actions";
import { ROLE_LABELS, type Login } from "@/domain/access";
import { ROLES } from "@/domain/types";

const ROLE_OPTIONS = ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] }));

export interface StaffOption {
  value: string;
  label: string;
}

/** Menyambungkan akun ke karyawannya, supaya jadwalnya muncul setelah login. */
function StaffPicker({ options, defaultValue = "" }: { options: StaffOption[]; defaultValue?: string }) {
  return <SelectField label="Karyawan, untuk menampilkan jadwalnya" name="staffId" defaultValue={defaultValue} placeholder="Belum disambungkan" options={options} required={false} />;
}

function Credentials() {
  return (
    <>
      <TextField label="Email" name="email" type="email" maxLength={200} required />
      <TextField label="Password awal" name="password" type="password" autoComplete="new-password" minLength={10} maxLength={72} required />
      <p className="text-[13px] text-muted">Minimal 10 huruf atau angka. Kasih langsung ke orangnya, jangan lewat grup.</p>
    </>
  );
}

export function MemberDialog({ staff }: { staff: StaffOption[] }) {
  return (
    <FormDialog trigger="Tambah akun tim" secondary title="Tambah akun tim" action={createLogin} submitLabel="Buat akun">
      <TextField label="Nama" name="name" maxLength={60} required />
      <SelectField label="Role" name="role" defaultValue="" placeholder="Pilih role" options={ROLE_OPTIONS} />
      <StaffPicker options={staff} />
      <Credentials />
    </FormDialog>
  );
}

export function HostLoginDialog({ hosts }: { hosts: { value: string; label: string }[] }) {
  return (
    <FormDialog trigger="Tambah akun host" secondary title="Tambah akun host" action={createLogin} submitLabel="Buat akun">
      <input type="hidden" name="role" value="host" />
      <SelectField label="Host" name="hostId" defaultValue="" placeholder="Pilih host" options={hosts} />
      <Credentials />
    </FormDialog>
  );
}

export function EditLoginDialog({ login, staff }: { login: Login; staff: StaffOption[] }) {
  return (
    <FormDialog trigger="Ubah" triggerLabel={`Ubah akun ${login.name}`} title={`Ubah akun ${login.name}`} action={saveLogin}>
      <input type="hidden" name="id" value={login.id} />
      {login.role === "host" ? (
        <input type="hidden" name="role" value="host" />
      ) : (
        <>
          <TextField label="Nama" name="name" defaultValue={login.name} maxLength={60} required />
          <SelectField label="Role" name="role" defaultValue={login.role} options={ROLE_OPTIONS} />
          <StaffPicker options={staff} defaultValue={login.staffId ?? ""} />
        </>
      )}
      <SelectField
        label="Status"
        name="status"
        defaultValue={login.status}
        options={[
          { value: "AKTIF", label: "Aktif" },
          { value: "NONAKTIF", label: "Nonaktif, tidak bisa membuka apa pun" },
        ]}
      />
    </FormDialog>
  );
}
