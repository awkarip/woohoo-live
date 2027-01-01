/** Jawaban server action ke form. Dipakai semua file *-actions.ts. */
import { revalidatePath } from "next/cache";
import type { FormState } from "@/domain/form-state";
import type { SaveResult } from "./source";

export const failure = (message: string): FormState => ({ status: "error", message });
export const INVALID = failure("Isian tidak valid. Muat ulang halaman.");
export const OWNER_ONLY = failure("Hanya owner yang bisa mengubah ini.");

/** Setelah tersimpan, semua halaman dihitung ulang karena datanya saling terhubung. */
export function finish(result: SaveResult, message: string): FormState {
  if (!result.ok) return failure(result.error);
  revalidatePath("/", "layout");
  return { status: "saved", message };
}
