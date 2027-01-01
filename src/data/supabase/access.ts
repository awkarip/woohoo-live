/** Akun login tim dan host. */
import { z } from "zod";
import type { Login } from "@/domain/access";
import { canSeeFinance } from "@/domain/finance";
import { ROLES } from "@/domain/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { createDataClient } from "@/lib/supabase/server";
import type { AccessSource } from "../access-source";
import type { SaveResult } from "../source";

const status = z.enum(["active", "inactive"]).transform((s): Login["status"] => (s === "active" ? "AKTIF" : "NONAKTIF"));
const memberRow = z
  .object({ user_id: z.string(), name: z.string(), role: z.enum(ROLES), status, staff_id: z.string().nullable() })
  .transform(({ user_id: id, staff_id: staffId, ...row }): Login => ({ ...row, id, hostId: null, staffId }));
const hostRow = z
  .object({ user_id: z.string(), host_id: z.string(), status, hosts: z.object({ name: z.string() }) })
  .transform((row): Login => ({ id: row.user_id, name: row.hosts.name, role: "host", status: row.status, hostId: row.host_id, staffId: null }));

const toStatus = (value: Login["status"]) => (value === "AKTIF" ? "active" : "inactive");
const DUPLICATE = "23505";
const STAFF_TAKEN: SaveResult = { ok: false, error: "Karyawan ini sudah disambungkan ke akun lain." };
const NOT_FOUND: SaveResult = { ok: false, error: "Akun tidak ditemukan. Muat ulang halaman." };

/** RLS menyembunyikan baris yang tidak boleh diubah, jadi hasilnya kosong tanpa error. */
async function updateLogin(table: "members" | "host_logins", agencyId: string, id: string, values: Record<string, string | null>): Promise<SaveResult> {
  const supabase = await createDataClient();
  const { data, error } = await supabase.from(table).update(values).eq("user_id", id).eq("agency_id", agencyId).select("user_id");
  if (error?.code === DUPLICATE) return STAFF_TAKEN;
  if (error) throw new Error(`Gagal menyimpan akun: ${error.message}`);
  return data.length > 0 ? { ok: true } : NOT_FOUND;
}

export const supabaseAccess: AccessSource = {
  async listLogins(viewer) {
    if (!canSeeFinance(viewer.role)) return [];
    const supabase = await createDataClient();
    const [members, hosts] = await Promise.all([
      supabase.from("members").select("user_id, name, role, status, staff_id").eq("agency_id", viewer.agencyId).order("created_at").limit(200),
      supabase.from("host_logins").select("user_id, host_id, status, hosts(name)").eq("agency_id", viewer.agencyId).limit(500),
    ]);
    const error = members.error ?? hosts.error;
    if (error) throw new Error(`Gagal membaca akun: ${error.message}`);
    return [...z.array(memberRow).parse(members.data), ...z.array(hostRow).parse(hosts.data)];
  },

  async createLogin(viewer, { email, password, person }) {
    // Kunci di bawah melewati RLS, jadi owner diperiksa di sini juga. Agensinya selalu agensi owner itu.
    if (!canSeeFinance(viewer.role)) return NOT_FOUND;
    const admin = createAdminClient();
    if (!admin) return { ok: false, error: "SUPABASE_SECRET_KEY belum diisi di server, jadi akun belum bisa dibuat dari sini." };
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (created.error) {
      if (created.error.code === "email_exists") return { ok: false, error: "Email ini sudah dipakai akun lain." };
      if (created.error.code === "weak_password") return { ok: false, error: "Passwordnya terlalu gampang ditebak. Ganti yang lain." };
      throw new Error(`Gagal membuat akun: ${created.error.message}`);
    }
    const base = { user_id: created.data.user.id, agency_id: viewer.agencyId };
    const { error } =
      person.role === "host"
        ? await admin.from("host_logins").insert({ ...base, host_id: person.hostId })
        : await admin.from("members").insert({ ...base, name: person.name, role: person.role, staff_id: person.staffId });
    if (!error) return { ok: true };
    // Tanpa keanggotaan akunnya tidak berguna, dan emailnya jadi tidak bisa dipakai lagi.
    const removed = await admin.auth.admin.deleteUser(created.data.user.id);
    if (removed.error) throw new Error(`Gagal membatalkan akun: ${removed.error.message}`);
    if (error.code === DUPLICATE) return person.role === "host" ? { ok: false, error: "Host ini sudah punya akun." } : STAFF_TAKEN;
    throw new Error(`Gagal menyimpan akun: ${error.message}`);
  },

  async saveMember(viewer, id, { name, role, status: next, staffId }) {
    return updateLogin("members", viewer.agencyId, id, { name, role, status: toStatus(next), staff_id: staffId });
  },
  async saveHostLogin(viewer, id, next) {
    return updateLogin("host_logins", viewer.agencyId, id, { status: toStatus(next) });
  },
};
