"use client";

import { unstable_rethrow, useRouter } from "next/navigation";
import { startTransition, useActionState, useState } from "react";
import { Card } from "@/components/Card";
import { SelectField, TextAreaField, TextField } from "@/components/Field";
import { PhotoField } from "@/components/PhotoField";
import { UnsavedChanges } from "@/components/UnsavedChanges";
import { submitReport } from "@/data/report-actions";
import type { HostAccount } from "@/data/report-source";
import type { FormState } from "@/domain/form-state";
import { REPORT_PHOTOS, type LiveReport } from "@/domain/live-report";
import { formatDate, formatDecimalInput, formatMinutes, formatNumber } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { ViolationField } from "./ViolationField";

interface ReportFormProps {
  /** Laporan yang ditolak, atau null untuk laporan baru. */
  report: LiveReport | null;
  accounts: HostAccount[];
  today: string;
  earliest: string;
}

export function ReportForm({ report, accounts, today, earliest }: ReportFormProps) {
  const router = useRouter();
  const [isTouched, setTouched] = useState(false);
  const [state, submit, pending] = useActionState<FormState, FormData>(
    async (previous, form) => {
      try {
        const next = await submitReport(previous, form);
        if (next.status === "saved") {
          setTouched(false);
          router.replace(`${ROUTES.report}?sent=1`);
        }
        return next;
      } catch (error) {
        unstable_rethrow(error);
        console.error(error);
        return { status: "error", message: "Belum terkirim. Periksa koneksi internet, lalu coba lagi." };
      }
    },
    { status: "idle" },
  );
  // Tidak memakai <form action>, karena React akan mengosongkan isian setiap kali server menjawab.
  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => submit(form));
  };
  const isDone = pending || state.status === "saved";

  return (
    <form onSubmit={handleSubmit} onChange={() => setTouched(true)} className="space-y-4">
      {isTouched && !isDone && <UnsavedChanges />}
      <input type="hidden" name="id" value={report?.id ?? ""} />
      <Card title="Live">
        <div className="grid grid-cols-2 gap-3">
          {report ? (
            <p className="text-muted">
              Tanggal
              <b className="mt-3 block text-ink">{formatDate(report.date)}</b>
            </p>
          ) : (
            <TextField label="Tanggal mulai" name="date" type="date" defaultValue={today} min={earliest} max={today} required />
          )}
          <SelectField
            label="Akun"
            name="accountId"
            defaultValue={report?.accountId ?? accounts.find((a) => a.isLast)?.id ?? ""}
            placeholder="Pilih akun"
            options={accounts.map((a) => ({ value: a.id, label: a.username }))}
          />
          <TextField label="Jam mulai" name="start" placeholder="11:50" defaultValue={report ? formatMinutes(report.startMin) : ""} required />
          <TextField label="Durasi (jam:menit)" name="duration" placeholder="3:25" defaultValue={report ? formatMinutes(report.durationMin) : ""} required />
        </div>
      </Card>
      <Card title="Hasil">
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Diamonds" name="diamonds" inputMode="decimal" placeholder="3.420" defaultValue={report ? formatNumber(report.diamonds) : ""} required />
          <TextField label="USD" name="usd" inputMode="decimal" placeholder="13,67" defaultValue={report ? formatDecimalInput(report.usd) : ""} required />
          <TextField label="Rewards (%)" name="rewardPct" inputMode="decimal" placeholder="40" defaultValue={report ? formatDecimalInput(report.rewardPct) : ""} required />
          <TextField label="Penonton puncak" name="peakViewers" inputMode="numeric" placeholder="175" defaultValue={report ? formatNumber(report.peakViewers) : ""} required />
          <TextField label="Follower baru" name="newFollowers" inputMode="numeric" placeholder="25" defaultValue={report ? formatNumber(report.newFollowers) : ""} required />
        </div>
      </Card>
      <ViolationField report={report} />
      <Card title="Bukti SS" subtitle={report ? "Pilih lagi hanya foto yang mau diganti." : "Ketiganya wajib."}>
        <div className="space-y-3">
          {REPORT_PHOTOS.map(({ kind, label }) => (
            <PhotoField key={kind} name={kind} label={label} required={!report} />
          ))}
        </div>
      </Card>
      <Card>
        <TextAreaField label="Catatan (boleh kosong)" name="note" rows={2} maxLength={300} defaultValue={report?.note} />
      </Card>
      <p role="alert" className="min-h-5 font-medium text-danger">
        {state.status === "error" && state.message}
      </p>
      <button
        type="submit"
        disabled={isDone}
        className="min-h-12 w-full cursor-pointer rounded-xl bg-accent text-base font-bold text-on-accent hover:bg-accent-dark disabled:cursor-default disabled:opacity-60"
      >
        {isDone ? "Mengirim..." : "Kirim laporan"}
      </button>
    </form>
  );
}
