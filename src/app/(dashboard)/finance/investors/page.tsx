import type { Metadata } from "next";
import { InvestorsPage } from "@/features/finance/InvestorsPage";

export const metadata: Metadata = { title: "Investor" };

export default async function Page({ searchParams }: PageProps<"/finance/investors">) {
  return <InvestorsPage params={await searchParams} />;
}
