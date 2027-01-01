/** Siapa boleh membuka apa. Database menjaga aturan yang sama lewat RLS, jadi ubah keduanya bersamaan. */
import type { Checked } from "./finance-input";
import { fail } from "./parse-result";
import { ROLES, type Role } from "./types";

/** `own` adalah jadwal milik sendiri. `attendance` adalah melihat absensi dan jadwal host. Mengubahnya butuh `live`. */
export type Area = "own" | "attendance" | "live" | "cash" | "finance";

const ACCESS: Record<Role, readonly Area[]> = {
  owner: ["attendance", "live", "cash", "finance"],
  manager: ["own", "attendance", "live", "cash"],
  talent_manager: ["own", "attendance", "live"],
  production: ["own", "attendance"],
};
export const can = (role: Role, area: Area): boolean => ACCESS[role].includes(area);

export const ROLE_LABELS: Record<Role | "host", string> = {
  owner: "Owner",
  manager: "Manager",
  talent_manager: "Talent Manager",
  production: "Tim Produksi",
  host: "Host",
};

/** Satu akun login. Host ikut di daftar ini, tapi disimpan terpisah dari tim. */
export interface Login {
  /** ID penggunanya. */
  id: string;
  name: string;
  role: Role | "host";
  status: "AKTIF" | "NONAKTIF";
  /** null untuk tim. */
  hostId: string | null;
  /** Karyawan pemilik akun tim, untuk menampilkan jadwalnya. null kalau belum disambungkan. */
  staffId: string | null;
}

export interface NewLogin {
  email: string;
  password: string;
  /** Untuk host, namanya mengikuti daftar host. */
  person: { role: Role; name: string; staffId: string | null } | { role: "host"; hostId: string };
}

const MIN_PASSWORD = 10;

function parseMemberName(text: string): Checked<string> {
  const name = text.trim().replace(/\s+/g, " ");
  if (!name) return fail("Isi namanya.");
  return name.length > 60 ? fail("Nama paling panjang 60 huruf.") : { ok: true, value: name };
}

export type MemberInput = Pick<Login, "name" | "status" | "staffId"> & { role: Role };

export function parseMember(form: { name: string; role: string; status: string; staffId: string }): Checked<MemberInput> {
  const name = parseMemberName(form.name);
  const role = ROLES.find((r) => r === form.role);
  if (!name.ok) return name;
  if (!role) return fail("Pilih rolenya.");
  return { ok: true, value: { name: name.value, role, status: form.status === "NONAKTIF" ? "NONAKTIF" : "AKTIF", staffId: form.staffId || null } };
}

export function parseNewLogin(form: { name: string; role: string; hostId: string; staffId: string; email: string; password: string }): Checked<NewLogin> {
  const email = form.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return fail("Emailnya belum benar.");
  // Supabase memotong password yang lebih dari 72 byte.
  if (form.password.length < MIN_PASSWORD || new TextEncoder().encode(form.password).length > 72) return fail(`Password minimal ${MIN_PASSWORD} huruf atau angka, dan paling panjang 72.`);
  if (form.role === "host") {
    return form.hostId ? { ok: true, value: { email, password: form.password, person: { role: "host", hostId: form.hostId } } } : fail("Pilih hostnya.");
  }
  const member = parseMember({ ...form, status: "AKTIF" });
  if (!member.ok) return member;
  return { ok: true, value: { email, password: form.password, person: { role: member.value.role, name: member.value.name, staffId: member.value.staffId } } };
}
