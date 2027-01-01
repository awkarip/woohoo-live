import type { Metadata } from "next";
import { CompanyPage } from "@/features/settings/CompanyPage";

export const metadata: Metadata = { title: "Perusahaan" };

export default function Page() {
  return <CompanyPage />;
}
