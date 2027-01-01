import type { Metadata } from "next";
import { AccessPage } from "@/features/settings/AccessPage";

export const metadata: Metadata = { title: "Akun & role" };

export default function Page() {
  return <AccessPage />;
}
