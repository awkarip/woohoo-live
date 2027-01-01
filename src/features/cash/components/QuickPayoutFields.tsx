import { parseMoney } from "@/domain/parse-input";
import { PAYOUT_KINDS, type PayoutKind, type TiktokAccount } from "@/domain/types";
import { formatRupiah, PAYOUT_DESCRIPTIONS, PAYOUT_LABELS } from "@/lib/format";
import type { Draft } from "../hooks/useQuickCash";
import { CONTROL, LABEL } from "./quick-styles";

const KINDS = [...PAYOUT_KINDS, ""] as const;

/** Pilihan pertama saat mencatat uang masuk, karena isian berikutnya tergantung jenisnya. */
export function IncomeKinds({ value, onChange }: { value: Draft["payoutKind"]; onChange: (kind: Draft["payoutKind"]) => void }) {
  return (
    <div role="group" aria-label="Jenis uang masuk" className="mb-3 flex flex-wrap gap-1.5">
      {KINDS.map((kind) => (
        <button
          key={kind}
          type="button"
          aria-pressed={value === kind}
          onClick={() => onChange(kind)}
          className={`min-h-8 cursor-pointer rounded-lg border px-3 text-[13px] font-medium ${value === kind ? "border-accent bg-accent-soft text-accent" : "border-line text-muted hover:text-ink"}`}
        >
          {kind ? PAYOUT_LABELS[kind] : "Lainnya"}
        </button>
      ))}
    </div>
  );
}

function deductionNote({ payoutGross, amount }: Draft) {
  const gross = parseMoney(payoutGross);
  const received = parseMoney(amount);
  if (!gross.ok || !received.ok || !gross.value || !received.value) return null;
  const deduction = gross.value - received.value;
  return deduction < 0 ? <span className="text-danger">Lebih kecil dari yang diterima</span> : `Potongan ${formatRupiah(deduction)}`;
}

interface QuickPayoutFieldsProps {
  kind: PayoutKind;
  draft: Draft;
  accounts: TiktokAccount[];
  onChange: (changes: Partial<Draft>) => void;
}

/** Dari akun mana, live bulan apa, dan berapa sebelum dipotong. Keterangannya ditulis otomatis. */
export function QuickPayoutFields({ kind, draft, accounts, onChange }: QuickPayoutFieldsProps) {
  const account = accounts.find((a) => a.id === draft.payoutAccountId);
  return (
    <>
      <input type="hidden" name="description" value={[PAYOUT_DESCRIPTIONS[kind], account && `@${account.username}`].filter(Boolean).join(" ")} />
      {kind === "commission" ? (
        <input type="hidden" name="payoutAccountId" value="" />
      ) : (
        <label className={LABEL}>
          Dari akun
          {/* Akun nonaktif tetap bisa dipilih, karena saldo lamanya mungkin baru ditarik sekarang. */}
          <select data-start name="payoutAccountId" value={draft.payoutAccountId} onChange={(e) => onChange({ payoutAccountId: e.target.value })} required={kind === "gift"} className={CONTROL}>
            <option value="">{kind === "gift" ? "Pilih akun" : "Tidak tahu"}</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>@{a.username}{a.status === "NONAKTIF" ? " (nonaktif)" : ""}</option>
            ))}
          </select>
        </label>
      )}
      <label className={LABEL}>
        Untuk live bulan
        <input type="month" name="payoutMonth" value={draft.payoutMonth} onChange={(e) => onChange({ payoutMonth: e.target.value })} required className={CONTROL} />
      </label>
      <label className={LABEL}>
        Sebelum potongan
        <input name="payoutGross" value={draft.payoutGross} onChange={(e) => onChange({ payoutGross: e.target.value })} placeholder="Boleh kosong" autoComplete="off" className={`${CONTROL} tabular-nums`} />
        <span className="mt-0.5 block min-h-4 text-xs tabular-nums">{deductionNote(draft)}</span>
      </label>
    </>
  );
}
