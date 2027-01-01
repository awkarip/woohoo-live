"use client";

import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import { importBackstage } from "@/data/partner-actions";
import { findHeader, guessColumns, MAX_BACKSTAGE_ROWS, readBackstage, type BackstageColumns, type Cell } from "@/domain/backstage";
import { readTable } from "@/lib/read-table";

interface LoadedFile {
  name: string;
  table: Cell[][];
  headerIndex: number;
}

/** File dibaca di browser dan tidak disimpan. Yang tersimpan hanya hasil pilihannya. */
export function useBackstageFile(month: string, onSaved: (message: string) => void) {
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [columns, setColumns] = useState<BackstageColumns>({ username: null, diamonds: null, liveMin: null, days: null });
  const [error, setError] = useState("");
  const [isSaving, startSaving] = useTransition();

  const open = async (picked: File | undefined) => {
    setError("");
    setFile(null);
    if (!picked) return;
    try {
      const table = await readTable(picked);
      const headerIndex = findHeader(table);
      if (table.length <= headerIndex + 1) return setError("File ini kosong. Di Backstage, pilih bulannya dulu lalu tekan Export.");
      if (table.length > MAX_BACKSTAGE_ROWS) return setError(`File ini lebih dari ${MAX_BACKSTAGE_ROWS} baris.`);
      setColumns(guessColumns(table[headerIndex] ?? []));
      setFile({ name: picked.name, table, headerIndex });
    } catch (reason) {
      console.error(reason);
      setError("File ini tidak bisa dibaca. Pakai file .xlsx atau .csv asli dari tombol Export di Backstage.");
    }
  };

  const content = file && readBackstage(file.table, file.headerIndex, columns);
  const save = () =>
    startSaving(async () => {
      if (!content) return;
      try {
        const result = await importBackstage(month, content.results);
        if (result.status === "error") return setError(result.message);
        if (result.status !== "saved") return;
        setFile(null);
        setError("");
        onSaved(result.message);
      } catch (reason) {
        unstable_rethrow(reason);
        console.error(reason);
        setError("Belum tersimpan. Periksa koneksi internet, lalu coba lagi.");
      }
    });

  const header = file?.table[file.headerIndex] ?? [];
  return { file, header, columns, setColumns, content, error, isSaving, open, close: () => setFile(null), save };
}
