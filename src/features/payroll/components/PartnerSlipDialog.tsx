import { TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { savePartnerSlip } from "@/data/partner-actions";
import type { AgentRow, CreatorRow, PartnerInput, PartnerKind } from "@/domain/creator";
import { formatMinutes, formatNumber } from "@/lib/format";

const optional = (value: number) => (value ? formatNumber(value) : "");

/** Isian yang tidak ditampilkan tetap dikirim, supaya tidak ikut terhapus. */
function KeptFields({ kind, personId, month, input, shown }: { kind: PartnerKind; personId: string; month: string; input: PartnerInput; shown: string[] }) {
  const values: Record<string, string> = {
    kind,
    personId,
    month,
    diamonds: String(input.diamonds),
    days: String(input.days),
    liveMin: formatMinutes(input.liveMin),
    commission: String(input.commission),
    amount: String(input.amount),
    note: input.note,
  };
  return Object.entries(values)
    .filter(([name]) => !shown.includes(name))
    .map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />);
}

export function CreatorSlipDialog({ row, month }: { row: CreatorRow; month: string }) {
  const { creator, input, paid, isFilled } = row;
  const commission = (
    <TextField
      label="Rincian komisi dari host ini (Rp)"
      name="commission"
      defaultValue={optional(input.commission)}
      inputMode="numeric"
      placeholder="Boleh diisi belakangan"
    />
  );
  return (
    <FormDialog
      trigger={paid ? "Isi komisi" : isFilled ? "Ubah hasil" : "Isi hasil"}
      triggerLabel={`Isi hasil ${creator.name}`}
      title={`${paid ? "Komisi" : "Hasil live"} ${creator.name}`}
      action={savePartnerSlip}
    >
      <KeptFields
        {...{ month, input }}
        kind="creator"
        personId={creator.id}
        shown={paid ? ["commission"] : ["commission", "diamonds", "days", "liveMin", "note"]}
      />
      {!paid && (
        <>
          <TextField label="Berlian sebulan" name="diamonds" defaultValue={optional(input.diamonds)} inputMode="numeric" placeholder="60.000" required />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Hari live" name="days" defaultValue={optional(input.days)} inputMode="numeric" placeholder="18" required />
            <TextField label="Jam live" name="liveMin" defaultValue={input.liveMin ? formatMinutes(input.liveMin) : ""} placeholder="70 atau 70:30" required />
          </div>
        </>
      )}
      {commission}
      {!paid && <TextField label="Catatan" name="note" defaultValue={input.note} maxLength={300} placeholder="Boleh kosong" />}
      <p className="text-[13px] text-muted">
        {paid ? "Bonusnya sudah dibayar, jadi hanya komisinya yang bisa diubah." : "Lihat angkanya di TikTok Backstage. Bonusnya dihitung otomatis."}
      </p>
    </FormDialog>
  );
}

export function AgentSlipDialog({ row, month }: { row: AgentRow; month: string }) {
  const { agent, input } = row;
  return (
    <FormDialog trigger="Isi bayaran" triggerLabel={`Isi bayaran ${agent.name}`} title={`Bayaran ${agent.name}`} action={savePartnerSlip}>
      <KeptFields {...{ month, input }} kind="agent" personId={agent.id} shown={["amount", "note"]} />
      <TextField label="Bayaran bulan ini (Rp)" name="amount" defaultValue={optional(input.amount)} inputMode="numeric" required />
      <TextField label="Catatan" name="note" defaultValue={input.note} maxLength={300} placeholder="Boleh kosong, misalnya cara hitungnya" />
    </FormDialog>
  );
}
