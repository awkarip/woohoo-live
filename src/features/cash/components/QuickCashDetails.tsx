import { TextField } from "@/components/Field";
import { PhotoField } from "@/components/PhotoField";

/** Kolom uang TikTok tetap wajib dikirim, walau kosong. */
const PAYOUT_FIELDS = ["payoutMonth", "payoutUsd", "payoutGross", "payoutAccountId"];

/** Isian yang jarang dipakai, jadi disembunyikan dulu. */
export function QuickCashDetails({ isPayout, payee, onPayee }: { isPayout: boolean; payee: string; onPayee: (payee: string) => void }) {
  return (
    <details className="mt-2">
      <summary className="inline-block cursor-pointer py-1 text-[13px] font-semibold text-accent">{isPayout ? "Foto bukti, USD, dan catatan" : "Foto nota, nomor bukti, dan catatan"}</summary>
      <div className="mt-2 grid gap-3 text-[13px] sm:grid-cols-2 lg:grid-cols-[1.6fr_1.2fr_1fr_0.5fr_1.6fr]">
        <div className="space-y-2">
          <PhotoField label={isPayout ? "Foto bukti tarik" : "Foto nota"} name="photo" required={false} />
        </div>
        {isPayout && <TextField label="Pengirim" name="payee" value={payee} onChange={(e) => onPayee(e.target.value)} maxLength={100} />}
        <TextField label="Nomor bukti" name="reference" maxLength={100} />
        {isPayout ? (
          <TextField label="USD" name="payoutUsd" inputMode="decimal" />
        ) : (
          <TextField label="Qty" name="qty" defaultValue="1" inputMode="decimal" />
        )}
        <TextField label="Catatan" name="note" maxLength={300} />
      </div>
      <input type="hidden" name="id" value="" />
      {isPayout ? <input type="hidden" name="qty" value="1" /> : PAYOUT_FIELDS.map((name) => <input key={name} type="hidden" name={name} value="" />)}
    </details>
  );
}
