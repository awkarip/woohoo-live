"use client";

import { unstable_rethrow } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { BUTTON } from "@/components/styles";
import type { FormState } from "@/domain/form-state";
import { Toast, useToast } from "./Toast";

type FormAction = (state: FormState, form: FormData) => Promise<FormState>;

interface FormDialogProps {
  trigger: React.ReactNode;
  /** Untuk pembaca layar, misalnya "Ubah ALYA". */
  triggerLabel?: string;
  primary?: boolean;
  /** Tombol abu-abu, untuk halaman yang punya beberapa tombol tambah. */
  secondary?: boolean;
  /** Menggantikan gaya tombol pembukanya. */
  triggerClassName?: string;
  title: string;
  action: FormAction;
  /** Tulisan di tombol simpan. */
  submitLabel?: string;
  /** Isi form. Harus punya `name` di setiap input. */
  children: React.ReactNode;
}

const PRIMARY = `${BUTTON} bg-accent text-on-accent hover:bg-accent-dark`;

/** Tombol kecil di baris tabel. Abu-abu, supaya yang menonjol isinya. Di HP lebih tinggi supaya gampang disentuh. */
const ROW = "cursor-pointer rounded px-1 py-1.5 font-medium text-muted hover:text-accent sm:py-0";
const SECONDARY = "min-h-9 cursor-pointer rounded-lg border border-line bg-card px-3.5 font-semibold hover:border-muted";

/** Tombol yang membuka form di dalam dialog. Dialog tertutup sendiri setelah tersimpan. */
export function FormDialog({ trigger, triggerLabel, primary, secondary, triggerClassName, title, action, submitLabel, children }: FormDialogProps) {
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useToast();

  return (
    <>
      <button
        type="button"
        aria-label={triggerLabel}
        onClick={() => setOpen(true)}
        className={triggerClassName ?? (primary ? PRIMARY : secondary ? SECONDARY : ROW)}
      >
        {trigger}
      </button>
      {open && (
        <DialogForm title={title} action={action} submitLabel={submitLabel} onSaved={setToast} onClose={() => setOpen(false)}>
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
  submitLabel?: string;
  onSaved: (message: string) => void;
  onClose: () => void;
  children: React.ReactNode;
}

function DialogForm({ title, action, submitLabel = "Simpan", onSaved, onClose, children }: DialogFormProps) {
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
      className="m-auto w-[min(460px,94vw)] rounded-xl bg-card p-5 text-left whitespace-normal text-ink backdrop:bg-black/45"
    >
      <form onSubmit={handleSubmit}>
        <h2 className="mb-4 text-lg font-bold">{title}</h2>
        <div className="space-y-3">{children}</div>
        <input type="hidden" name="confirmed" value={needsConfirmation ? state.confirmed : ""} />
        <p role="alert" className={`mt-3 min-h-5 font-medium ${needsConfirmation ? "text-warn" : "text-danger"}`}>
          {(state.status === "error" || needsConfirmation) && state.message}
        </p>
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={close} className={`${BUTTON} border border-line hover:border-muted`}>
            Batal
          </button>
          <button type="submit" disabled={pending} className={PRIMARY}>
            {pending ? "Menyimpan..." : needsConfirmation ? `Tetap ${submitLabel.toLowerCase()}` : submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
