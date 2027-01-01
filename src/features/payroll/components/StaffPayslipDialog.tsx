import { TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { saveStaffPayslip } from "@/data/staff-actions";
import type { AttendanceSummary } from "@/domain/attendance";
import type { StaffPayrollRow } from "@/domain/staff";
import { formatNumber, formatRupiah } from "@/lib/format";

const optional = (value: number) => (value ? formatNumber(value) : "");

/** `attendance` hanya mengisi kolom hari kerja yang masih kosong. Owner tetap yang menyimpan. */
export function StaffPayslipDialog({ row, month, attendance }: { row: StaffPayrollRow; month: string; attendance: AttendanceSummary }) {
  const { staff, input, advanceRemaining } = row;
  const { payType } = staff;
  const field = { inputMode: "numeric", placeholder: "Boleh kosong" } as const;
  return (
    <FormDialog secondary trigger="Isi slip" title={`Slip ${staff.name}`} action={saveStaffPayslip}>
      <input type="hidden" name="staffId" value={staff.id} />
      <input type="hidden" name="month" value={month} />
      {payType === "daily" ? (
        <>
          <TextField label="Hari kerja" name="units" defaultValue={optional(input.units || attendance.days)} inputMode="numeric" placeholder="Contoh 22" />
          <p className="text-[13px] text-muted">
            Menurut absensi: {attendance.days} hari{attendance.needsCheck > 0 && `, ${attendance.needsCheck} di antaranya perlu dicek`}.
          </p>
        </>
      ) : (
        <input type="hidden" name="units" value={input.units} />
      )}
      <TextField
        label={payType === "project" ? "Nilai proyek bulan ini (Rp)" : "Gaji pokok khusus bulan ini (Rp)"}
        name="baseOverride"
        defaultValue={input.baseOverride === null ? "" : formatNumber(input.baseOverride)}
        inputMode="numeric"
        placeholder={payType === "project" ? "Total semua proyek" : "Kosong berarti gaji normal"}
      />
      <TextField label="Bonus (Rp)" name="extraBonus" defaultValue={optional(input.extraBonus)} {...field} />
      <TextField label="Potongan (Rp)" name="deduction" defaultValue={optional(input.deduction)} {...field} />
      <TextField label={`Potong kasbon (Rp), sisa ${formatRupiah(advanceRemaining)}`} name="advance" defaultValue={optional(input.advance)} {...field} />
      <TextField label="PPh 21 (Rp)" name="tax" defaultValue={optional(input.tax)} {...field} />
      <TextField label="Catatan di slip" name="note" defaultValue={input.note} maxLength={300} placeholder="Boleh kosong, misalnya nama proyek" />
    </FormDialog>
  );
}
