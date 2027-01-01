import type { Metadata } from "next";
import { HostReportFormPage } from "@/features/host-report/HostReportFormPage";

export const metadata: Metadata = { title: "Isi Laporan" };

export default function Page() {
  return <HostReportFormPage id={null} />;
}
