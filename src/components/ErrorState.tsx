"use client";

import { useEffect } from "react";

export function ErrorState({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="p-10 text-center">
      <p className="font-semibold">Data gagal dimuat.</p>
      <p className="mt-1 text-muted">Periksa koneksi internet, lalu coba lagi.</p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-4 cursor-pointer rounded-lg bg-accent px-4 py-2 font-semibold text-white hover:bg-accent-dark"
      >
        Coba lagi
      </button>
    </div>
  );
}
