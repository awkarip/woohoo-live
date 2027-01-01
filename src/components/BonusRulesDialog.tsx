import { TextAreaField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { saveBonusRules } from "@/data/partner-actions";
import { TIER_COUNT, type BonusRules } from "@/domain/creator";
import { formatNumber } from "@/lib/format";

export function BonusRulesDialog({ rules }: { rules: BonusRules | null }) {
  return (
    <FormDialog trigger={rules ? "Aturan bonus" : "Isi aturan bonus"} primary={!rules} secondary title="Aturan bonus host luar" action={saveBonusRules}>
      <p className="text-[13px] text-muted">
        Host harus memenuhi Berlian, hari, dan jam live sekaligus. Perubahan berlaku untuk semua bonus yang belum dibayar, termasuk bulan lama.
      </p>
      {Array.from({ length: TIER_COUNT }, (_, i) => (
        <div key={i} className="grid grid-cols-2 gap-3">
          <TextField label={`Tier ${i + 1}: minimal hari`} name="days" defaultValue={rules?.tiers[i]?.days} inputMode="numeric" required />
          <TextField label="Minimal jam" name="hours" defaultValue={rules?.tiers[i]?.hours} inputMode="numeric" required />
        </div>
      ))}
      <TextAreaField
        label="Tabel bonus"
        name="table"
        rows={11}
        defaultValue={rules?.rows.map((r) => [r.diamonds, ...r.pay].map(formatNumber).join("  ")).join("\n")}
        placeholder={"10.000  40.000  60.000  80.000"}
        required
      />
      <p className="text-[13px] text-muted">Satu baris berisi Berlian, lalu bonus tier 1, 2, dan 3. Bisa ditempel langsung dari tabel.</p>
    </FormDialog>
  );
}
