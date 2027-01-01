"use client";

import { useEffect } from "react";

interface ErrorStateProps {
  error: unknown;
  retry: () => void;
  /** Nama halamannya, supaya jelas bagian mana yang rusak. */
  page?: string;
}

/** Kode dari server, untuk dicocokkan dengan lognya. Pesan aslinya tidak ditampilkan. */
const codeOf = (error: unknown): string => (error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : "");

export function ErrorState({ error, retry, page }: ErrorStateProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="p-10 text-center">
      <p className="font-semibold">{page ? `Halaman ${page} gagal dimuat.` : "Data gagal dimuat."}</p>
      <p className="mt-1 text-muted">Periksa koneksi internet, lalu coba lagi.</p>
      {codeOf(error) && <p className="mt-1 text-xs text-muted">Kode kesalahan: {codeOf(error)}</p>}
      <button
        type="button"
        onClick={() => retry()}
        className="mt-4 cursor-pointer rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent hover:bg-accent-dark"
      >
        Coba lagi
      </button>
    </div>
  );
}
