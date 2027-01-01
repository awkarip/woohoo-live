"use server";

import { z } from "zod";
import { isDate, shiftDate, todayInJakarta } from "@/domain/calendar";
import { canSeeFinance } from "@/domain/finance";
import type { FormState } from "@/domain/form-state";
import { HOST_TYPES, parseHostName } from "@/domain/roster";
import { HOST_DIVISION, parseStaff } from "@/domain/staff";
import { failure, finish, INVALID } from "./action-result";
import { checkName } from "./check-name";
import { currentSource } from "./current-source";
import { requireAccess, type Viewer } from "./viewer";

const text = z.string().max(300);
const addForm = z.object({ division: text, name: text, type: z.enum(HOST_TYPES).catch("BELUM DIISI"), payType: text.default(""), rate: text.default(""), confirmed: text });
const removeForm = z.object({ kind: z.enum(["host", "staff"]), personId: z.string().min(1).max(64), lastDay: z.string().refine(isDate) });

/** Jadwal paling jauh yang ikut dikosongkan saat orangnya keluar. */
const AHEAD_DAYS = 400;

const STAFF_OWNER_ONLY = failure("Karyawan selain host hanya bisa diubah owner.");

/** Orang yang pernah keluar diaktifkan lagi, supaya riwayatnya tersambung dan namanya tidak dobel. */
const askReturn = (name: string): FormState => ({
  status: "confirm",
  message: `${name} pernah terdaftar dan sudah keluar. Tekan Tetap tambah kalau orangnya masuk lagi.`,
  confirmed: name,
});

export async function addPerson(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireAccess("live");
  const fields = addForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  return fields.data.division === HOST_DIVISION ? addHost(viewer, fields.data) : addStaff(viewer, fields.data);
}

async function addHost(viewer: Viewer, { name: typed, type, confirmed }: z.infer<typeof addForm>): Promise<FormState> {
  const name = parseHostName(typed);
  if (!name.ok) return failure(name.error);
  const source = currentSource();
  const hosts = await source.listHosts(viewer);
  const former = hosts.find((h) => h.status === "NONAKTIF" && h.name === name.value);
  if (former) {
    if (confirmed !== name.value) return askReturn(name.value);
    return finish(await source.saveHost(viewer, { id: former.id, name: former.name, type: former.type, note: former.note, status: "AKTIF" }), `${name.value} aktif lagi.`);
  }
  const problem = checkName(name.value, null, confirmed, hosts);
  return problem ?? finish(await source.saveHost(viewer, { id: null, name: name.value, type, status: "AKTIF", note: "" }), `${name.value} ditambahkan.`);
}

async function addStaff(viewer: Viewer, { name: typed, division, payType, rate, confirmed }: z.infer<typeof addForm>): Promise<FormState> {
  if (!canSeeFinance(viewer.role)) return STAFF_OWNER_ONLY;
  const name = typed.trim().replace(/\s+/g, " ");
  const source = currentSource();
  const staff = await source.listStaff(viewer);
  const former = staff.find((s) => s.status === "NONAKTIF" && s.name.toLowerCase() === name.toLowerCase());
  if (former) {
    if (confirmed !== former.name) return askReturn(former.name);
    const { id, name: savedName, position, division: savedDivision, payType: savedPay, rate: savedRate } = former;
    return finish(await source.saveStaff(viewer, id, { name: savedName, position, division: savedDivision, payType: savedPay, rate: savedRate, status: "AKTIF" }), `${savedName} aktif lagi.`);
  }
  const person = parseStaff({ name, division, payType, rate, position: "", status: "AKTIF" });
  if (!person.ok) return failure(person.error);
  const problem = checkName(person.value.name, null, confirmed, staff);
  return problem ?? finish(await source.saveStaff(viewer, null, person.value), `${person.value.name} ditambahkan.`);
}

/** Ditandai keluar, bukan dihapus: absensi, live, dan gajinya tetap ada. Jadwal setelah hari terakhirnya dikosongkan. */
export async function removePerson(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireAccess("live");
  const fields = removeForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const { kind, personId, lastDay } = fields.data;
  if (kind === "staff" && !canSeeFinance(viewer.role)) return STAFF_OWNER_ONLY;
  if (lastDay > todayInJakarta()) return failure("Hari terakhirnya paling lambat hari ini.");

  const source = currentSource();
  const [hosts, staff, schedules] = await Promise.all([
    source.listHosts(viewer),
    source.listStaff(viewer),
    source.listSchedules(viewer, shiftDate(lastDay, 1), shiftDate(lastDay, AHEAD_DAYS)),
  ]);
  const host = kind === "host" ? hosts.find((h) => h.id === personId) : undefined;
  const person = kind === "staff" ? staff.find((s) => s.id === personId) : undefined;
  const found = host ?? person;
  if (!found) return INVALID;

  const later = schedules.filter((s) => s.kind === kind && s.personId === personId);
  if (later.length > 0) {
    const cleared = await source.saveSchedules(viewer, later.map(({ date }) => ({ kind, personId, date, value: "clear" })));
    if (!cleared.ok) return failure(cleared.error);
  }
  const done = `${found.name} sudah keluar dari jadwal.`;
  if (host) return finish(await source.saveHost(viewer, { id: host.id, name: host.name, type: host.type, note: host.note, status: "NONAKTIF" }), done);
  if (!person) return INVALID;
  const { name, position, division, payType, rate } = person;
  return finish(await source.saveStaff(viewer, person.id, { name, position, division, payType, rate, status: "NONAKTIF" }), done);
}
