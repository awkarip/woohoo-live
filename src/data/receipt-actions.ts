"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/domain/form-state";
import { failure } from "./action-result";
import { currentSource } from "./current-source";
import { readReceipt } from "./read-receipt";
import { requireAccess } from "./viewer";

export async function saveReceipt(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireAccess("cash");
  const [cashId, photo] = [form.get("cashId"), form.get("photo")];
  if (typeof cashId !== "string" || !cashId || !(photo instanceof File)) return failure("Isian tidak valid. Muat ulang halaman.");
  const receipt = await readReceipt(photo);
  if (!receipt.ok) return failure(receipt.error);
  const result = await currentSource().saveReceipt(viewer, cashId, receipt.value);
  if (!result.ok) return failure(result.error);
  revalidatePath("/", "layout");
  return { status: "saved", message: "Nota tersimpan." };
}
