"use client";

import { useState, useTransition } from "react";
import { Card } from "@/components/Card";
import { Toast, useToast } from "@/components/Toast";
import { UnsavedChanges } from "@/components/UnsavedChanges";
import { saveSessions } from "@/data/session-actions";
import { NO_SCHEDULE } from "@/domain/report-board";
import { firstDraftError, parseDraft, type DraftErrors } from "@/domain/session-draft";
import { formatLabel } from "@/lib/format";
import { trySave } from "@/lib/try-save";
import { useSessionDrafts, type PendingHost } from "../hooks/useSessionDrafts";
import type { AccountOption } from "./EditSession";
import { HostRow, ROW_GRID } from "./HostRow";
import { SortToggle, type SortBy } from "./SortToggle";

const COLUMNS = ["Host", "Status", "Akun", "Jadwal", "Masuk", "Durasi", "Koin", "Pelanggaran", "USD", "Keterangan", ""];
const NO_ERRORS: DraftErrors = {};

const byName = (a: PendingHost, b: PendingHost) => a.name.localeCompare(b.name, "id", { numeric: true });
const bySchedule = (a: PendingHost, b: PendingHost) =>
  (a.scheduleMin ?? NO_SCHEDULE) - (b.scheduleMin ?? NO_SCHEDULE) || byName(a, b);

interface SessionFormProps {
  date: string;
  hosts: PendingHost[];
  accounts: AccountOption[];
  /** Ditampilkan kalau tidak ada host yang perlu diisi. */
  emptyMessage: string;
}

export function SessionForm({ date, hosts, accounts, emptyMessage }: SessionFormProps) {
  const { draftOf, errors, filled, isTouched, dispatch } = useSessionDrafts(hosts);
  const [sortBy, setSortBy] = useState<SortBy>("schedule");
  const [problem, setProblem] = useState("");
  const [toast, showToast] = useToast();
  const [isSaving, startSaving] = useTransition();

  const sorted = [...hosts].sort(sortBy === "schedule" ? bySchedule : byName);
  const expected = sorted.filter((h) => !h.isAbsent);
  const absent = sorted.filter((h) => h.isAbsent);
  const rowsOf = (list: PendingHost[]) => (
    <ul className="xl:divide-y xl:divide-line">
      {list.map((host) => (
        <HostRow key={host.id} host={host} draft={draftOf(host)} errors={errors[host.id] ?? NO_ERRORS} accounts={accounts} dispatch={dispatch} />
      ))}
    </ul>
  );
  // Keterangan tanpa status ikut diperiksa, supaya tidak hilang diam-diam.
  const filledSorted = sorted.filter((host) => filled.includes(host) || draftOf(host).note.trim());

  const reject = (rowErrors: Record<string, DraftErrors>, message?: string) => {
    dispatch({ type: "reject", errors: rowErrors });
    const host = sorted.find((h) => rowErrors[h.id]);
    setProblem(message ?? `${host?.name}: ${firstDraftError(rowErrors[host?.id ?? ""] ?? {})}`);
    // Menunggu React menandai kolomnya dulu.
    setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  };

  const save = () => {
    const sessions = filledSorted.map((host) => ({ hostId: host.id, draft: draftOf(host) }));
    if (sessions.length === 0) return setProblem("Pilih status minimal satu host.");
    const rowErrors: Record<string, DraftErrors> = {};
    for (const { hostId, draft } of sessions) {
      const result = parseDraft(hostId, draft);
      if (!result.ok) rowErrors[hostId] = result.errors;
    }
    if (Object.keys(rowErrors).length > 0) return reject(rowErrors);

    setProblem("");
    startSaving(async () => {
      const result = await trySave(() => saveSessions({ date, sessions }));
      if (!result.ok) return reject(("rowErrors" in result && result.rowErrors) || {}, result.error);
      dispatch({ type: "saved" });
      showToast(result.message);
    });
  };

  return (
    <>
      <Toast message={toast} />
      {isTouched && <UnsavedChanges />}
      {hosts.length === 0 ? (
        <Card>
          <p className="py-4 text-center text-muted">{emptyMessage}</p>
        </Card>
      ) : (
        <Card
          title={`Belum diisi (${expected.length})`}
          subtitle="Jadwal terisi dari Absensi, jam masuk dari mesin, akun dari data terakhir. Host tanpa status tidak ikut disimpan."
          action={<SortToggle value={sortBy} onChange={setSortBy} onMarkAll={() => dispatch({ type: "markPresent", hosts })} />}
        >
          <div aria-hidden className={`${ROW_GRID} border-b border-line pb-2 text-xs font-semibold text-muted max-xl:hidden`}>
            {COLUMNS.map((column) => (
              <span key={column}>{column}</span>
            ))}
          </div>
          {expected.length > 0 ? rowsOf(expected) : <p className="py-4 text-center text-muted">Semua host yang dijadwalkan sudah tercatat.</p>}
          {absent.length > 0 && (
            <details className="mb-4 rounded-xl border border-line bg-page p-3">
              <summary className="cursor-pointer font-semibold">
                Tidak live menurut Absensi ({absent.length})
                <span className="ml-2 font-normal text-muted">{absent.map((h) => `${h.name} ${describeAbsence(h)}`).join(", ")}</span>
              </summary>
              <p className="my-2 text-[13px] text-muted">Ikut tersimpan saat klik Simpan. Kalau ternyata live, ganti statusnya jadi Hadir.</p>
              {rowsOf(absent)}
            </details>
          )}
          <div className="sticky bottom-0 -mx-4 -mb-4 flex flex-wrap items-center justify-end gap-x-4 gap-y-1 rounded-b-xl border-t border-line bg-card px-4 py-3 sm:-mx-5 sm:-mb-5 sm:px-5">
            <span aria-live="polite" className="mr-auto text-muted">
              {filled.length > 0 ? readyMessage(filled.length, filled.filter((h) => draftOf(h).status !== "HADIR").length) : "Belum ada host yang diisi"}
            </span>
            <p role="alert" className="font-medium text-danger">
              {problem}
            </p>
            <button
              type="button"
              onClick={save}
              disabled={isSaving}
              className="min-h-10 cursor-pointer rounded-lg bg-accent px-5 font-semibold text-on-accent hover:bg-accent-dark disabled:cursor-default disabled:opacity-60"
            >
              {isSaving ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </Card>
      )}
    </>
  );
}

const describeAbsence = ({ initial }: PendingHost) => (initial.note || formatLabel(initial.status)).toLowerCase();
const readyMessage = (total: number, notLive: number) => `${total} host siap disimpan${notLive > 0 ? `, ${notLive} tidak live` : ""}`;
