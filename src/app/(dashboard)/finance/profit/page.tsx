import type { Metadata } from "next";
import { ProfitLossPage } from "@/features/finance/ProfitLossPage";

export const metadata: Metadata = { title: "Laba rugi" };

export default async function Page({ searchParams }: PageProps<"/finance/profit">) {
  return <ProfitLossPage params={await searchParams} />;
}
