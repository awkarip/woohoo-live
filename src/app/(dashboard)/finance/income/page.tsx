import type { Metadata } from "next";
import { BreakdownPage } from "@/features/finance/BreakdownPage";

export const metadata: Metadata = { title: "Pendapatan" };

export default async function Page({ searchParams }: PageProps<"/finance/income">) {
  return <BreakdownPage type="income" params={await searchParams} />;
}
