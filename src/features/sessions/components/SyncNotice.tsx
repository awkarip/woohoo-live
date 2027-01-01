import { FormDialog } from "@/components/FormDialog";
import { syncSession } from "@/data/session-actions";
import { latenessMinutes } from "@/domain/session";
import { syncKey, type SessionSync } from "@/domain/session-sync";
import type { LiveSession } from "@/domain/types";
import { formatDate, formatMinutes } from "@/lib/format";

interface SyncNoticeProps {
  session: LiveSession;
  sync: SessionSync;
  hostName: string;
  canEdit: boolean;
}

/** Denda di gaji memakai yang tersimpan di sini, jadi bedanya dengan Absensi harus kelihatan. */
export function SyncNotice({ session, sync, hostName, canEdit }: SyncNoticeProps) {
  const { changes, next } = sync;
  return (
    <div className="flex flex-wrap items-center gap-x-3 rounded-lg bg-warn-soft px-2.5 py-1 text-[13px] text-warn">
      <span>
        <b>Beda sama Absensi.</b> {changes.map((c) => `${c.label} di sini ${c.saved}, di Absensi ${c.attendance}`).join(". ")}.
      </span>
      {canEdit && !next && <span>Cek dulu mana yang benar, lalu perbaiki lewat Ubah atau di Absensi.</span>}
      {canEdit && next && (
        <FormDialog
          trigger="Samakan"
          triggerLabel={`Samakan ${hostName} dengan Absensi`}
          triggerClassName="cursor-pointer py-1 font-semibold underline"
          title={`Samakan ${hostName}, ${formatDate(session.date)}?`}
          submitLabel="Samakan"
          action={syncSession}
        >
          <input type="hidden" name="id" value={session.id} />
          <input type="hidden" name="date" value={session.date} />
          <input type="hidden" name="seen" value={syncKey(sync)} />
          <ul className="space-y-1">
            {changes.map((c) => (
              <li key={c.label}>
                {c.label}: {c.saved} menjadi <b>{c.attendance}</b>
              </li>
            ))}
            {next.status === "HADIR" && (
              <li>
                Terlambat: {formatMinutes(latenessMinutes(session))} menjadi <b>{formatMinutes(latenessMinutes(next))}</b>
              </li>
            )}
          </ul>
          <p className="text-muted">Koin, USD, dan durasi tidak berubah.{session.review && " Data ini harus diperiksa owner lagi."}</p>
        </FormDialog>
      )}
    </div>
  );
}
