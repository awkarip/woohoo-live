import { TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { savePayslip } from "@/data/payroll-actions";
import type { PayrollRow } from "@/domain/payroll";
import { formatNumber, formatRupiah } from "@/lib/format";

export function PayslipInputDialog({ row, month }: { row: PayrollRow; month: string }) {
  const { host, input, advanceRemaining } = row;
  const optional = (value: number) => (value ? formatNumber(value) : "");
  const field = { inputMode: "numeric", placeholder: "Boleh kosong" } as const;
  return (
    <FormDialog secondary trigger="Isi bonus dan potongan" title={`Bonus dan potongan ${host.name}`} action={savePayslip}>
      <input type="hidden" name="hostId" value={host.id} />
      <input type="hidden" name="month" value={month} />
      <TextField
        label="Gaji pokok khusus (Rp)"
        name="baseOverride"
        defaultValue={input.baseOverride === null ? "" : formatNumber(input.baseOverride)}
        inputMode="numeric"
        placeholder="Kosong berarti pakai skema koin"
      />
      <TextField label="Saweria yang diterima (Rp)" name="saweria" defaultValue={optional(input.saweria)} {...field} />
      <TextField label="Bonus tambahan (Rp)" name="extraBonus" defaultValue={optional(input.extraBonus)} {...field} />
      <TextField
        label={`Potong kasbon (Rp), sisa ${formatRupiah(advanceRemaining)}`}
        name="advance"
        defaultValue={optional(input.advance)}
        {...field}
      />
      <TextField label="PPh 21 (Rp)" name="tax" defaultValue={optional(input.tax)} {...field} />
      <TextField label="Catatan di slip" name="note" defaultValue={input.note} maxLength={300} placeholder="Boleh kosong" />
    </FormDialog>
  );
}
