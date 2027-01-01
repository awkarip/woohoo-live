"use client";

import { useState } from "react";
import { Icon } from "./Icon";
import { shrinkPhoto } from "@/lib/shrink-photo";

const NOT_READY = "Fotonya masih disiapkan. Tunggu sebentar.";
const UNREADABLE = "Foto ini tidak bisa dibaca. Pakai foto JPG atau PNG.";

/** Pilihan foto. Isinya diganti dengan versi kecil sebelum form dikirim. */
export function PhotoField({ label, name, required = true }: { label: string; name: string; required?: boolean }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState("");

  const handleChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setError("");
    input.setCustomValidity("");
    if (!file) return;
    input.setCustomValidity(NOT_READY);
    const photo = await shrinkPhoto(file);
    // Pengguna sudah memilih foto lain selagi yang ini disiapkan.
    if (input.files?.[0] !== file) return;
    input.setCustomValidity("");
    if (!photo) {
      input.value = "";
      setError(UNREADABLE);
      return;
    }
    const transfer = new DataTransfer();
    transfer.items.add(photo);
    input.files = transfer.files;
    setPreview(URL.createObjectURL(photo));
  };

  return (
    <>
      <label className="block">
        <span className="text-[13px] font-medium text-muted">{label}</span>
        {/* Input aslinya transparan di atas kotak ini, karena tulisan tombol bawaan browser tidak bisa diubah. */}
        <span className="relative mt-1 flex min-h-14 items-center gap-3 rounded-lg border border-line bg-card p-2 hover:border-muted has-focus-visible:outline-2 has-focus-visible:outline-accent">
          <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md bg-fill text-muted">
            {/* eslint-disable-next-line @next/next/no-img-element -- foto lokal, belum ada di server */}
            {preview ? <img src={preview} alt="Foto yang dipilih" className="size-full object-cover" /> : <Icon name="photo" />}
          </span>
          <span className="min-w-0 flex-1 font-semibold">{preview ? "Foto sudah dipilih" : "Pilih foto"}</span>
          {preview && <span className="pr-1 font-semibold text-accent">Ganti</span>}
          <input name={name} type="file" accept="image/*" onChange={handleChange} required={required} className="absolute inset-0 size-full cursor-pointer opacity-0" />
        </span>
      </label>
      {error && (
        <p role="alert" className="text-[13px] font-medium text-danger">
          {error}
        </p>
      )}
    </>
  );
}
