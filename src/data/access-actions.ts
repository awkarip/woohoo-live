"use server";

import { z } from "zod";
import { parseMember, parseNewLogin } from "@/domain/access";
import type { FormState } from "@/domain/form-state";
import { failure, finish, INVALID } from "./action-result";
import { currentSource } from "./current-source";
import { requireAccess } from "./viewer";

const text = z.string().max(300);
const newForm = z.object({ name: text.default(""), role: text, hostId: text.default(""), staffId: text.default(""), email: text, password: text });
const editForm = z.object({ id: text.min(1), name: text.default(""), role: text, status: text, staffId: text.default("") });

export async function createLogin(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireAccess("finance");
  const fields = newForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const login = parseNewLogin(fields.data);
  if (!login.ok) return failure(login.error);
  return finish(await currentSource().createLogin(viewer, login.value), "Akun dibuat.");
}

export async function saveLogin(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireAccess("finance");
  const fields = editForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const { id, role, status } = fields.data;
  if (role === "host") return finish(await currentSource().saveHostLogin(viewer, id, status === "NONAKTIF" ? "NONAKTIF" : "AKTIF"), "Akun tersimpan.");
  const member = parseMember(fields.data);
  if (!member.ok) return failure(member.error);
  return finish(await currentSource().saveMember(viewer, id, member.value), "Akun tersimpan.");
}
