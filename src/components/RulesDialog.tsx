import { TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { savePayrollRules } from "@/data/payroll-actions";
import { RULE_GROUPS, type PayrollRules, type RuleGroup } from "@/domain/payroll-rules";
import { formatDecimalInput, formatNumber } from "@/lib/format";

/** `group` membuka satu kelompok saja. Kelompok lain ikut terkirim apa adanya, karena aturannya disimpan sekaligus. */
export function RulesDialog({ rules, group }: { rules: PayrollRules | null; group?: RuleGroup }) {
  const shown = RULE_GROUPS.filter((g) => !group || g.key === group);
  const hidden = rules ? RULE_GROUPS.filter((g) => !shown.includes(g)).flatMap((g) => [...g.fields]) : [];
  const title = group ? `Ubah ${shown[0]?.title.toLowerCase()}` : "Aturan gaji";
  const valueOf = (key: keyof PayrollRules, kind: string) => (rules ? (kind === "whole" ? formatNumber(rules[key]) : formatDecimalInput(rules[key])) : "");
  return (
    <FormDialog
      trigger={group ? "Ubah" : rules ? "Aturan gaji" : "Isi aturan gaji"}
      triggerLabel={group && title}
      primary={!rules}
      secondary={!group}
      title={title}
      action={savePayrollRules}
    >
      <p className="text-[13px] text-muted">
        Hanya owner yang bisa melihat ini. Perubahan berlaku untuk semua slip yang belum dibayar, termasuk bulan lama. Isi 0 kalau tidak dipakai.
      </p>
      {hidden.map(({ key, kind }) => (
        <input key={key} type="hidden" name={key} value={valueOf(key, kind)} />
      ))}
      {shown.map(({ key: groupKey, title: groupTitle, fields }) => (
        <fieldset key={groupKey} className="border-t border-line pt-3">
          <legend className="sr-only">{groupTitle}</legend>
          {!group && (
            <p aria-hidden className="mb-3 font-bold">
              {groupTitle}
            </p>
          )}
          <div className="grid grid-cols-2 items-end gap-3">
            {fields.map(({ key, label, kind }) => (
              <TextField key={key} label={label} name={key} defaultValue={valueOf(key, kind)} inputMode={kind === "whole" ? "numeric" : "decimal"} required />
            ))}
          </div>
        </fieldset>
      ))}
    </FormDialog>
  );
}
