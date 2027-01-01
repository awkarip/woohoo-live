import type { Metadata } from "next";
import { LedgerPage } from "@/features/finance/LedgerPage";

export const metadata: Metadata = { title: "Buku kas" };

export default async function Page({ searchParams }: PageProps<"/finance/ledger">) {
  return <LedgerPage params={await searchParams} />;
}
