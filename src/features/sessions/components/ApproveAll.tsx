import { FormDialog } from "@/components/FormDialog";
import { approveDate } from "@/data/closing-actions";
import { canBulkApprove } from "@/domain/session";
import type { LiveSession } from "@/domain/types";
import { formatDate } from "@/lib/format";

export function ApproveAll({ date, sessions }: { date: string; sessions: LiveSession[] }) {
  const count = sessions.filter(canBulkApprove).length;
  if (count === 0) return null;
  return (
    <FormDialog secondary trigger={`Setujui semua (${count})`} title={`Setujui ${count} data ${formatDate(date)}?`} submitLabel="Setujui" action={approveDate}>
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="count" value={count} />
      <p>Data yang belum lengkap, sudah ditolak, atau USD-nya janggal tidak ikut disetujui.</p>
    </FormDialog>
  );
}
