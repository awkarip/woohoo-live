import type { Metadata } from "next";
import { OverviewPage } from "@/features/overview/OverviewPage";

export const metadata: Metadata = { title: "Beranda" };

export default async function Page({ searchParams }: PageProps<"/overview">) {
  return <OverviewPage params={await searchParams} />;
}
