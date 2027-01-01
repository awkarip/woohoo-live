import type { Metadata } from "next";
import { ReportReviewPage } from "@/features/sessions/ReportReviewPage";

export const metadata: Metadata = { title: "Periksa Laporan" };

export default async function Page({ params }: PageProps<"/sessions/reports/[id]">) {
  return <ReportReviewPage id={(await params).id} />;
}
