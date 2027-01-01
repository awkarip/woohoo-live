import type { Metadata } from "next";
import { HostReportFormPage } from "@/features/host-report/HostReportFormPage";

export const metadata: Metadata = { title: "Perbaiki Laporan" };

export default async function Page({ params }: PageProps<"/report/[id]">) {
  return <HostReportFormPage id={(await params).id} />;
}
