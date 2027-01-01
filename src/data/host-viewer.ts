import { redirect } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { todayInJakarta } from "@/domain/calendar";
import { ROUTES } from "@/lib/routes";
import { isDemoMode } from "@/lib/supabase/env";
import { createDataClient } from "@/lib/supabase/server";
import { demoAgencies } from "./demo/seed";

/** Host yang sedang login. Sengaja bukan Viewer, supaya tidak bisa dipakai di query milik tim. */
export interface HostViewer {
  hostId: string;
  hostName: string;
  agencyId: string;
  agencyName: string;
}

/** Host aktif pertama, baik di data contoh maupun data asli di komputer ini. */
function demoHost(): HostViewer {
  const [agency] = demoAgencies(todayInJakarta());
  const host = agency?.hosts.find((h) => h.status === "AKTIF");
  if (!agency || !host) redirect(ROUTES.noAccess);
  return { hostId: host.id, hostName: host.name, agencyId: agency.id, agencyName: agency.name };
}

const profileRow = z.object({ agency_id: z.string(), host_id: z.string(), host_name: z.string(), agency_name: z.string() });

/** Yang belum login dikirim ke /login. Yang bukan host aktif dikirim ke /no-access. */
export const getHostViewer = cache(async (): Promise<HostViewer> => {
  if (isDemoMode()) return demoHost();

  const supabase = await createDataClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session) redirect(ROUTES.login);
  const { data, error } = await supabase.rpc("my_host_profile");
  if (error) throw new Error(`Gagal membaca login host: ${error.message}`);
  const [profile] = z.array(profileRow).parse(data);
  if (!profile) redirect(ROUTES.noAccess);
  return { hostId: profile.host_id, hostName: profile.host_name, agencyId: profile.agency_id, agencyName: profile.agency_name };
});
