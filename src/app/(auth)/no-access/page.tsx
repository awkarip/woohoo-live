import type { Metadata } from "next";
import { NoAccessPage } from "@/features/auth/NoAccessPage";

export const metadata: Metadata = { title: "Belum punya akses" };

export default function Page() {
  return <NoAccessPage />;
}
