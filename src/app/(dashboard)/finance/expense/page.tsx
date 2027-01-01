import type { Metadata } from "next";
import { BreakdownPage } from "@/features/finance/BreakdownPage";

export const metadata: Metadata = { title: "Biaya" };

export default async function Page({ searchParams }: PageProps<"/finance/expense">) {
  return <BreakdownPage type="expense" params={await searchParams} />;
}
