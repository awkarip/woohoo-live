import type { Metadata } from "next";
import { SummaryPage } from "@/features/finance/SummaryPage";

export const metadata: Metadata = { title: "Keuangan" };

export default async function Page({ searchParams }: PageProps<"/finance">) {
  return <SummaryPage params={await searchParams} />;
}
