import type { FormState } from "@/domain/form-state";
import { findSimilarName } from "@/domain/roster";
import { failure } from "./action-result";

interface Entry {
  id: string;
  name: string;
}

/** Mengembalikan pesan kalau nama tidak bisa langsung dipakai, atau null kalau aman. */
export function checkName(name: string, id: string | null, confirmed: string, existing: Entry[]): FormState | null {
  const current = existing.find((entry) => entry.id === id);
  if (id && !current) return failure("Data tidak ditemukan. Muat ulang halaman.");
  if (current?.name === name) return null;

  const others = existing.filter((entry) => entry.id !== id).map((entry) => entry.name);
  if (others.some((other) => other.toLowerCase() === name.toLowerCase())) return failure(`${name} sudah ada di daftar.`);
  const similar = confirmed === name ? null : findSimilarName(name, others);
  if (!similar) return null;
  return {
    status: "confirm",
    message: `${name} mirip dengan ${similar} yang sudah ada. Kalau memang berbeda, tekan Tetap simpan.`,
    confirmed: name,
  };
}
