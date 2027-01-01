"use server";

import { z } from "zod";
import { MAX_SHIFTS, parseCompany, parseShifts } from "@/domain/company";
import type { FormState } from "@/domain/form-state";
import { failure, finish, INVALID } from "./action-result";
import { currentSource } from "./current-source";
import { requireAccess } from "./viewer";

const text = z.string().max(400);
const companyForm = z.object({ name: text, address: text, approver: text });
const shiftForm = z.array(text).max(MAX_SHIFTS);

export async function saveCompany(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireAccess("finance");
  const fields = companyForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const company = parseCompany(fields.data);
  if (!company.ok) return failure(company.error);
  return finish(await currentSource().saveCompany(viewer, company.value), "Profil perusahaan tersimpan.");
}

export async function saveShifts(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireAccess("finance");
  const names = shiftForm.safeParse(form.getAll("shiftName"));
  const starts = shiftForm.safeParse(form.getAll("shiftStart"));
  if (!names.success || !starts.success || names.data.length !== starts.data.length) return INVALID;
  const shifts = parseShifts(names.data.map((name, i) => ({ name, start: starts.data[i] ?? "" })));
  if (!shifts.ok) return failure(shifts.error);
  return finish(await currentSource().saveShifts(viewer, shifts.value), "Pilihan jam tersimpan.");
}
