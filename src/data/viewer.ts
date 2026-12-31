import { redirect } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import type { Role } from "@/domain/types";
import { ROUTES } from "@/lib/routes";
import { isDemoMode } from "@/lib/supabase/env";
import { createDataClient } from "@/lib/supabase/server";

/** Pengguna yang sedang membuka halaman. Semua query wajib menerimanya. */
export interface Viewer {
  name: string;
  role: Role;
  agencyId: string;
  agencyName: string;
}

const memberRow = z.object({
  name: z.string(),
  role: z.enum(["owner", "officer"]),
  agency_id: z.string(),
  agencies: z.object({ name: z.string() }),
});

function demoViewer(): Viewer {
  const role: Role = process.env.DEMO_ROLE === "officer" ? "officer" : "owner";
  const name = role === "owner" ? "Owner contoh" : "Officer contoh";
  return { name, role, agencyId: "demo-a", agencyName: "Agensi Contoh A" };
}

/** Yang belum login dikirim ke /login. Yang tidak punya agensi aktif dikirim ke /no-access. */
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
  if (!data) redirect(ROUTES.noAccess);

  const member = memberRow.parse(data);
  return { name: member.name, role: member.role, agencyId: member.agency_id, agencyName: member.agencies.name };
});
