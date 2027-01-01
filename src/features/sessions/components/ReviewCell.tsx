import { SelectField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { Tag } from "@/components/Tag";
import { reviewSession } from "@/data/closing-actions";
import type { LiveSession } from "@/domain/types";

const LABELS = { approved: "DISETUJUI", rejected: "DITOLAK" } as const;
const OPTIONS = [
  { value: "approved", label: "Setujui" },
  { value: "rejected", label: "Tolak" },
];

interface ReviewCellProps {
  session: LiveSession;
  hostName: string;
  canReview: boolean;
}

/** Hasil pemeriksaan owner. Manager hanya melihat hasil dan alasannya. */
export function ReviewCell({ session, hostName, canReview }: ReviewCellProps) {
  const { review } = session;
  return (
    <>
      <Tag value={review ? LABELS[review.result] : "BELUM DIPERIKSA"} />
      {canReview && (
        <span className="ml-1">
          <FormDialog
            trigger={review ? "Ganti" : "Periksa"}
            triggerLabel={`Periksa ${hostName}`}
            title={`Periksa data ${hostName}`}
            action={reviewSession}
          >
            <input type="hidden" name="id" value={session.id} />
            <input type="hidden" name="date" value={session.date} />
            <SelectField label="Hasil" name="result" defaultValue={review?.result ?? ""} placeholder="Pilih hasil" options={OPTIONS} />
            <TextField label="Alasan (wajib kalau ditolak)" name="note" defaultValue={review?.note ?? ""} maxLength={300} />
          </FormDialog>
        </span>
      )}
      {review?.note && <span className="block max-w-60 text-xs text-muted">{review.note}</span>}
    </>
  );
}
