"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { setUnsavedGuard } from "@/lib/unsaved-guard";

interface Pending {
  go: () => void;
  cancel: () => void;
}

const BUTTON = "min-h-10 cursor-pointer rounded-lg px-4 font-semibold";

/** Pasang selama ada isian yang belum disimpan. Menahan klik link, ganti tanggal, dan menutup tab. */
export function UnsavedChanges() {
  const router = useRouter();
  const [pending, setPending] = useState<Pending | null>(null);

  useEffect(() => {
    const warnBeforeClose = (event: BeforeUnloadEvent) => event.preventDefault();
    const holdLink = (event: MouseEvent) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link || link.target === "_blank" || link.origin !== window.location.origin) return;
      event.preventDefault();
      event.stopPropagation();
      setPending({ go: () => router.push(link.pathname + link.search), cancel: () => undefined });
    };
    const release = setUnsavedGuard((go, cancel) => setPending({ go, cancel }));
    window.addEventListener("beforeunload", warnBeforeClose);
    document.addEventListener("click", holdLink, true);
    return () => {
      release();
      window.removeEventListener("beforeunload", warnBeforeClose);
      document.removeEventListener("click", holdLink, true);
    };
  }, [router]);

  return pending && <LeaveDialog {...pending} onDone={() => setPending(null)} />;
}

function LeaveDialog({ go, cancel, onDone }: Pending & { onDone: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const stay = () => {
    cancel();
    onDone();
  };
  const leave = () => {
    onDone();
    go();
  };
  return (
    <dialog
      ref={dialog}
      onCancel={stay}
      aria-label="Isian belum disimpan"
      className="m-auto w-[min(420px,94vw)] rounded-xl bg-card p-5 text-ink backdrop:bg-black/45"
    >
      <h2 className="text-lg font-bold">Isian belum disimpan</h2>
      <p className="mt-1 text-muted">Kalau pindah sekarang, isian di halaman ini akan hilang.</p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={leave} className={`${BUTTON} border border-line hover:border-muted`}>
          Buang isian
        </button>
        <button type="button" onClick={stay} className={`${BUTTON} bg-accent text-on-accent hover:bg-accent-dark`}>
          Tetap di sini
        </button>
      </div>
    </dialog>
  );
}
