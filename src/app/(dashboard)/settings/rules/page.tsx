import type { Metadata } from "next";
import { RulesPage } from "@/features/settings/RulesPage";

export const metadata: Metadata = { title: "Aturan gaji & bonus" };

export default function Page() {
  return <RulesPage />;
}
