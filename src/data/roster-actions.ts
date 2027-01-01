"use server";

import { z } from "zod";
import type { FormState } from "@/domain/form-state";
import {
  EDITABLE_STATUSES,
  HOST_TYPES,
  parseHostName,
  parseUsername,
  type NameResult,
} from "@/domain/roster";
import { failure, finish } from "./action-result";
import { checkName } from "./check-name";
import { currentSource } from "./current-source";
import { requireAccess } from "./viewer";

const common = {
  id: z.string().max(64).transform((id) => id || null),
  name: z.string().max(300),
  status: z.enum(EDITABLE_STATUSES, "Pilih status."),
  note: z.string().trim().max(300, "Catatan paling panjang 300 huruf."),
  /** Nama mirip yang sudah disetujui pengguna. */
  confirmed: z.string().max(300),
};
const hostForm = z.object({ ...common, type: z.enum(HOST_TYPES, "Pilih tipe host.") });
const accountForm = z.object(common);

const firstIssue = (error: z.ZodError): FormState => failure(error.issues[0]?.message ?? "Isian tidak valid.");

export async function saveHost(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireAccess("live");
  const parsed = hostForm.safeParse(Object.fromEntries(form));
  if (!parsed.success) return firstIssue(parsed.error);
  const { id, type, status, note, confirmed } = parsed.data;
  const name: NameResult = parseHostName(parsed.data.name);
  if (!name.ok) return failure(name.error);

  const hosts = await currentSource().listHosts(viewer);
  const problem = checkName(name.value, id, confirmed, hosts);
  return problem ?? finish(await currentSource().saveHost(viewer, { id, name: name.value, type, status, note }), "Tersimpan.");
}

export async function saveAccount(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireAccess("live");
  const parsed = accountForm.safeParse(Object.fromEntries(form));
  if (!parsed.success) return firstIssue(parsed.error);
  const { id, status, note, confirmed } = parsed.data;
  const username: NameResult = parseUsername(parsed.data.name);
  if (!username.ok) return failure(username.error);

  const accounts = await currentSource().listAccounts(viewer);
  const entries = accounts.map((account) => ({ id: account.id, name: account.username }));
  const problem = checkName(username.value, id, confirmed, entries);
  return problem ?? finish(await currentSource().saveAccount(viewer, { id, username: username.value, status, note }), "Tersimpan.");
}
