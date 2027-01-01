import type { Metadata } from "next";
import { HostReportsPage } from "@/features/host-report/HostReportsPage";

export const metadata: Metadata = { title: "Jadwal & Laporan" };

export default async function Page({ searchParams }: PageProps<"/report">) {
  return <HostReportsPage params={await searchParams} />;
}
