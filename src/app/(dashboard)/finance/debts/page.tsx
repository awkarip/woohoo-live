import type { Metadata } from "next";
import { DebtsPage } from "@/features/finance/DebtsPage";

export const metadata: Metadata = { title: "Utang piutang" };

export default async function Page({ searchParams }: PageProps<"/finance/debts">) {
  return <DebtsPage params={await searchParams} />;
}
