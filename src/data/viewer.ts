import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { can, ROLE_LABELS, type Area } from "@/domain/access";
import { todayInJakarta } from "@/domain/calendar";
import { ROLES, type Role } from "@/domain/types";
import { DEMO_AGENCY_NAME } from "@/lib/app-name";
import { DEMO_ROLE_COOKIE } from "@/lib/preferences";
import { ROUTES } from "@/lib/routes";
import { isDemoMode } from "@/lib/supabase/env";
import { createDataClient } from "@/lib/supabase/server";
import { localDataFile } from "./demo/local-data";
import { demoAgencies } from "./demo/seed";

/** Pengguna yang sedang membuka halaman. Semua query wajib menerimanya. */
export interface Viewer {
  userId: string;
  name: string;
  role: Role;
  agencyId: string;
  agencyName: string;
}

const memberRow = z.object({
  name: z.string(),
  role: z.enum(ROLES),
  agency_id: z.string(),
  agencies: z.object({ name: z.string() }),
});

/** Mode contoh yang isinya diganti data asli di komputer ini. */
export const isLocalData = (): boolean => isDemoMode() && localDataFile() !== null;

/** Di mode contoh tidak ada login, jadi rolenya dipilih sendiri lewat "Lihat sebagai". */
async function demoViewer(): Promise<Viewer> {
  const chosen = (await cookies()).get(DEMO_ROLE_COOKIE)?.value ?? process.env.DEMO_ROLE;
  const role: Role = ROLES.find((r) => r === chosen) ?? "owner";
  return { userId: `demo-${role}`, name: `${ROLE_LABELS[role]} contoh`, role, agencyId: "demo-a", agencyName: demoAgencies(todayInJakarta())[0]?.name ?? DEMO_AGENCY_NAME };
}

/** Yang belum login dikirim ke /login. Yang bukan anggota tim dikirim ke halaman host. */
export const getViewer = cache(async (): Promise<Viewer> => {
  if (isDemoMode()) return demoViewer();

  const supabase = await createDataClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session) redirect(ROUTES.login);

  const { data, error } = await supabase
    .from("members")
    .select("name, role, agency_id, agencies(name)")
    .eq("user_id", session.claims.sub)
    .maybeSingle();
  if (error) throw new Error(`Gagal membaca keanggotaan: ${error.message}`);
  // Bukan anggota tim. Halaman host yang memeriksa apakah dia host.
  if (!data) redirect(ROUTES.report);

  const member = memberRow.parse(data);
  return { userId: session.claims.sub, name: member.name, role: member.role, agencyId: member.agency_id, agencyName: member.agencies.name };
});

/** Seperti getViewer(), tapi halaman atau aksinya dianggap tidak ada kalau rolenya tidak boleh. */
export async function requireAccess(area: Area): Promise<Viewer> {
  const viewer = await getViewer();
  if (!can(viewer.role, area)) notFound();
  return viewer;
}
