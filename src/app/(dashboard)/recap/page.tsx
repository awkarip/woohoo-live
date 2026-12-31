import type { Metadata } from "next";
import { RecapPage } from "@/features/recap/RecapPage";

export const metadata: Metadata = { title: "Rekap Live" };

export default async function Page({ searchParams }: PageProps<"/recap">) {
  return <RecapPage params={await searchParams} />;
}
