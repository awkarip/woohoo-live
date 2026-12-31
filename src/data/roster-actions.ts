"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/domain/form-state";
import {
  EDITABLE_STATUSES,
  findSimilarName,
  HOST_TYPES,
  parseHostName,
  parseUsername,
  type NameResult,
} from "@/domain/roster";
import { currentSource } from "./current-source";
import type { SaveResult } from "./source";
import { getViewer } from "./viewer";

const common = {
  id: z.string().max(64).transform((id) => id || null),
  name: z.string().max(300),
  status: z.enum(EDITABLE_STATUSES, "Pilih status."),
  /** Nama mirip yang sudah disetujui pengguna. */
  confirmed: z.string().max(300),
};
const hostForm = z.object({ ...common, type: z.enum(HOST_TYPES, "Pilih tipe host.") });
const accountForm = z.object(common);

const failure = (message: string): FormState => ({ status: "error", message });
const firstIssue = (error: z.ZodError): FormState => failure(error.issues[0]?.message ?? "Isian tidak valid.");

interface Entry {
  id: string;
  name: string;
}

/** Mengembalikan pesan kalau nama tidak bisa langsung dipakai, atau null kalau aman. */
function checkName(name: string, id: string | null, confirmed: string, existing: Entry[]): FormState | null {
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

async function finish(result: SaveResult): Promise<FormState> {
  if (!result.ok) return failure(result.error);
  // Nama dan status dipakai di semua halaman.
  revalidatePath("/", "layout");
  return { status: "saved", message: "Tersimpan." };
}

export async function saveHost(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  const parsed = hostForm.safeParse(Object.fromEntries(form));
  if (!parsed.success) return firstIssue(parsed.error);
  const { id, type, status, confirmed } = parsed.data;
  const name: NameResult = parseHostName(parsed.data.name);
  if (!name.ok) return failure(name.error);

  const hosts = await currentSource().listHosts(viewer);
  const problem = checkName(name.value, id, confirmed, hosts);
  return problem ?? finish(await currentSource().saveHost(viewer, { id, name: name.value, type, status }));
}

export async function saveAccount(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  const parsed = accountForm.safeParse(Object.fromEntries(form));
  if (!parsed.success) return firstIssue(parsed.error);
  const { id, status, confirmed } = parsed.data;
  const username: NameResult = parseUsername(parsed.data.name);
  if (!username.ok) return failure(username.error);

  const accounts = await currentSource().listAccounts(viewer);
  const entries = accounts.map((account) => ({ id: account.id, name: account.username }));
  const problem = checkName(username.value, id, confirmed, entries);
  return problem ?? finish(await currentSource().saveAccount(viewer, { id, username: username.value, status }));
}
