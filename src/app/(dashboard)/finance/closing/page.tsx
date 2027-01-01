import type { Metadata } from "next";
import { ClosingPage } from "@/features/finance/ClosingPage";

export const metadata: Metadata = { title: "Tutup buku" };

export default async function Page({ searchParams }: PageProps<"/finance/closing">) {
  return <ClosingPage params={await searchParams} />;
}
