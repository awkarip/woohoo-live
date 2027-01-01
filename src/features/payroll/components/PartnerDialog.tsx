import { SelectField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { saveAgent, saveCreator } from "@/data/partner-actions";
import type { Agent, Creator } from "@/domain/creator";

const STATUSES = [
  { value: "AKTIF", label: "Aktif" },
  { value: "NONAKTIF", label: "Nonaktif" },
];

function CommonFields({ person }: { person?: Agent | Creator }) {
  return (
    <>
      <TextField label="Catatan" name="note" defaultValue={person?.note} maxLength={300} placeholder="Boleh kosong" />
      {person ? <SelectField label="Status" name="status" defaultValue={person.status} options={STATUSES} /> : <input type="hidden" name="status" value="AKTIF" />}
    </>
  );
}

/** Agen nonaktif hanya muncul kalau memang sedang dipakai. */
const agentOptions = (agents: Agent[], current: string | null | undefined) =>
  agents.filter((a) => a.status === "AKTIF" || a.id === current).map((a) => ({ value: a.id, label: a.name }));

/** `creator` kosong berarti menambah host luar baru. */
export function CreatorDialog({ creator, agents }: { creator?: Creator; agents: Agent[] }) {
  return (
    <FormDialog
      trigger={creator ? "Ubah data" : "Tambah host luar"}
      triggerLabel={creator && `Ubah ${creator.name}`}
      primary={!creator}
      title={creator ? `Ubah ${creator.name}` : "Tambah host luar"}
      action={saveCreator}
    >
      <input type="hidden" name="id" value={creator?.id ?? ""} />
      <TextField label="Nama" name="name" defaultValue={creator?.name} maxLength={60} required />
      <TextField label="Username TikTok" name="username" defaultValue={creator?.username} maxLength={60} placeholder="@username" autoCapitalize="none" required />
      <SelectField
        label="Sub agent"
        name="agentId"
        defaultValue={creator?.agentId ?? ""}
        placeholder="Langsung di bawah agensi"
        required={false}
        options={agentOptions(agents, creator?.agentId)}
      />
      <CommonFields person={creator} />
      {!creator && <p className="text-[13px] text-muted">Khusus akun yang tidak dipegang agensi. Akun agensi tetap di Host & Akun.</p>}
    </FormDialog>
  );
}

/** `agent` kosong berarti menambah sub agent baru. */
export function AgentDialog({ agent, agents }: { agent?: Agent; agents: Agent[] }) {
  return (
    <FormDialog
      trigger={agent ? "Ubah data" : "Tambah sub agent"}
      triggerLabel={agent && `Ubah ${agent.name}`}
      primary={!agent}
      title={agent ? `Ubah ${agent.name}` : "Tambah sub agent"}
      action={saveAgent}
    >
      <input type="hidden" name="id" value={agent?.id ?? ""} />
      <TextField label="Nama" name="name" defaultValue={agent?.name} maxLength={60} required />
      <SelectField
        label="Dibina oleh"
        name="parentId"
        defaultValue={agent?.parentId ?? ""}
        placeholder="Langsung di bawah agensi"
        required={false}
        options={agentOptions(agents, agent?.parentId).filter((a) => a.value !== agent?.id)}
      />
      <CommonFields person={agent} />
    </FormDialog>
  );
}
