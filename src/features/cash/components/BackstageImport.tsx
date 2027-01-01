"use client";

import { Toast, useToast } from "@/components/Toast";
import { BACKSTAGE_FIELDS, groupBackstage, type BackstageField, type BackstageResult } from "@/domain/backstage";
import type { Creator } from "@/domain/creator";
import type { TiktokAccount } from "@/domain/types";
import { formatDuration, formatMonth, formatNumber } from "@/lib/format";
import { useBackstageFile } from "../hooks/useBackstageFile";

const FIELD_LABELS: Record<BackstageField, string> = { username: "Username", diamonds: "Total berlian", liveMin: "Durasi live", days: "Hari live" };
const PROBLEMS_SHOWN = 8;

interface BackstageImportProps {
  month: string;
  accounts: TiktokAccount[];
  creators: Creator[];
}

/** Pilih file, periksa pratinjaunya, baru simpan. */
export function BackstageImport({ month, accounts, creators }: BackstageImportProps) {
  const [toast, showToast] = useToast();
  const { file, header, columns, setColumns, content, error, isSaving, open, close, save } = useBackstageFile(month, showToast);
  const groups = content && groupBackstage(content.results, accounts, creators);

  return (
    <section aria-label="Impor Backstage" className="rounded-xl border border-line bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold">Impor file Backstage untuk {formatMonth(month)}</h2>
          <p className="text-[13px] text-muted">Di Backstage buka Creator data, pilih bulan yang sama, lalu tekan Export.</p>
        </div>
        <label className="inline-flex min-h-10 cursor-pointer items-center rounded-lg bg-accent px-4 font-semibold text-on-accent focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent hover:bg-accent-dark">
          {file ? "Ganti file" : "Pilih file"}
          <input
            type="file"
            accept=".xlsx,.csv"
            className="sr-only"
            onChange={(event) => {
              void open(event.currentTarget.files?.[0]);
              // Supaya file yang sama bisa dipilih lagi.
              event.currentTarget.value = "";
            }}
          />
        </label>
      </div>
      {error && <p role="alert" className="mt-3 font-medium text-danger">{error}</p>}
      {file && content && groups && (
        <div className="mt-4 space-y-4 border-t border-line pt-4">
          <p className="text-[13px] text-muted">
            <b className="text-ink">{file.name}</b>. Cocokkan kolomnya kalau ada yang salah.
          </p>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {BACKSTAGE_FIELDS.map((field) => (
              <label key={field} className="block text-[13px] font-medium text-muted">
                {FIELD_LABELS[field]}
                <select
                  value={columns[field] ?? ""}
                  onChange={(event) => setColumns({ ...columns, [field]: event.target.value === "" ? null : Number(event.target.value) })}
                  className="mt-1 block min-h-10 w-full rounded-lg border border-field bg-card px-2.5 text-base text-ink sm:text-sm"
                >
                  <option value="">{field === "username" || field === "diamonds" ? "Pilih kolom" : "Tidak ada"}</option>
                  {header.map((name, i) => (
                    <option key={i} value={i}>{String(name ?? "") || `Kolom ${i + 1}`}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Group title="Akun agensi" note="Jadi pembanding uang yang ditarik." results={groups.accounts} />
            <Group title="Host luar" note="Mengisi slip bonusnya, kecuali yang sudah dibayar." results={groups.creators} />
            <Group title="Belum dikenal" note="Tetap disimpan. Tambahkan ke daftar kalau memang akun kita." results={groups.unknown} />
          </div>
          {content.problems.length > 0 && (
            <div className="rounded-lg bg-warn-soft px-3 py-2 text-[13px] text-warn">
              <b>{content.problems.length} baris dilewati</b>
              <ul>
                {content.problems.slice(0, PROBLEMS_SHOWN).map((p) => (
                  <li key={p.row}>Baris {p.row}: {p.message}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={save} disabled={isSaving || content.results.length === 0} className="min-h-10 cursor-pointer rounded-lg bg-accent px-5 font-semibold text-on-accent hover:bg-accent-dark disabled:opacity-60">
              {isSaving ? "Menyimpan..." : `Simpan ${content.results.length} akun ke ${formatMonth(month)}`}
            </button>
            <button type="button" onClick={close} className="min-h-10 cursor-pointer font-semibold text-accent">Batal</button>
            <p className="text-[13px] text-muted">Angka lama untuk akun yang sama akan ditimpa. Kas tidak berubah.</p>
          </div>
        </div>
      )}
      <Toast message={toast} />
    </section>
  );
}

function Group({ title, note, results }: { title: string; note: string; results: BackstageResult[] }) {
  return (
    <div className="min-w-0">
      <h3 className="font-bold">{title} ({results.length})</h3>
      <p className="text-xs text-muted">{note}</p>
      <ul className="mt-1 max-h-60 divide-y divide-line overflow-y-auto">
        {results.map((r) => (
          <li key={r.username} className="flex items-baseline justify-between gap-3 py-1.5">
            <span className="min-w-0 truncate">@{r.username}</span>
            <span className="text-right whitespace-nowrap tabular-nums">
              <b className="font-semibold">{formatNumber(r.diamonds)}</b>
              <span className="block text-xs text-muted">{[r.liveMin !== null && formatDuration(r.liveMin), r.days !== null && `${r.days} hari`].filter(Boolean).join(" · ")}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
