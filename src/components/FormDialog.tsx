"use client";

import { unstable_rethrow } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import type { FormState } from "@/domain/form-state";
import { Toast, useToast } from "./Toast";

type FormAction = (state: FormState, form: FormData) => Promise<FormState>;

interface FormDialogProps {
  trigger: string;
  /** Untuk pembaca layar, misalnya "Ubah ALYA". */
  triggerLabel?: string;
  primary?: boolean;
  title: string;
  action: FormAction;
  /** Isi form. Harus punya `name` di setiap input. */
  children: React.ReactNode;
}

const BUTTON = "min-h-10 cursor-pointer rounded-lg px-4 font-semibold disabled:cursor-default disabled:opacity-60";
const PRIMARY = `${BUTTON} bg-accent text-white hover:bg-accent-dark`;

/** Tombol yang membuka form di dalam dialog. Dialog tertutup sendiri setelah tersimpan. */
export function FormDialog({ trigger, triggerLabel, primary, title, action, children }: FormDialogProps) {
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useToast();

  return (
    <>
      <button
        type="button"
        aria-label={triggerLabel}
        onClick={() => setOpen(true)}
        className={primary ? PRIMARY : "cursor-pointer rounded px-1 py-1.5 font-semibold text-accent"}
      >
        {trigger}
      </button>
      {open && (
        <DialogForm title={title} action={action} onSaved={setToast} onClose={() => setOpen(false)}>
          {children}
        </DialogForm>
      )}
      <Toast message={toast} />
    </>
  );
}

interface DialogFormProps {
  title: string;
  action: FormAction;
  onSaved: (message: string) => void;
  onClose: () => void;
  children: React.ReactNode;
}

function DialogForm({ title, action, onSaved, onClose, children }: DialogFormProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  // close() mengembalikan fokus ke tombol asal. onClose dipanggil langsung supaya tidak menunggu event browser.
  const close = () => {
    dialog.current?.close();
    onClose();
  };
  const [state, submit, pending] = useActionState<FormState, FormData>(
    async (previous, form) => {
      try {
        const next = await action(previous, form);
        if (next.status === "saved") {
          onSaved(next.message);
          close();
        }
        return next;
      } catch (error) {
        unstable_rethrow(error);
        console.error(error);
        return { status: "error", message: "Belum tersimpan. Periksa koneksi internet, lalu coba lagi." };
      }
    },
    { status: "idle" },
  );

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  // Tidak memakai <form action>, karena React akan mengosongkan isian setiap kali server menjawab.
  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => submit(form));
  };

  const needsConfirmation = state.status === "confirm";
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label={title}
      className="m-auto w-[min(460px,94vw)] rounded-xl bg-card p-5 text-left text-ink backdrop:bg-black/45"
    >
      <form onSubmit={handleSubmit}>
        <h2 className="mb-4 text-lg font-bold">{title}</h2>
        <div className="space-y-3">{children}</div>
        <input type="hidden" name="confirmed" value={needsConfirmation ? state.confirmed : ""} />
        <p role="alert" className={`mt-3 min-h-5 font-medium ${needsConfirmation ? "text-warn" : "text-accent-dark"}`}>
          {(state.status === "error" || needsConfirmation) && state.message}
        </p>
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={close} className={`${BUTTON} border border-line hover:border-muted`}>
            Batal
          </button>
          <button type="submit" disabled={pending} className={PRIMARY}>
            {pending ? "Menyimpan..." : needsConfirmation ? "Tetap simpan" : "Simpan"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
