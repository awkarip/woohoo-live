import type { Metadata } from "next";
import { HistoryPage } from "@/features/settings/HistoryPage";
import type { RawParams } from "@/lib/search-params";

export const metadata: Metadata = { title: "Riwayat perubahan" };

export default async function Page({ searchParams }: { searchParams: Promise<RawParams> }) {
  return <HistoryPage params={await searchParams} />;
}
