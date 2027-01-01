import type { Metadata } from "next";
import { HostResultPage } from "@/features/finance/HostResultPage";

export const metadata: Metadata = { title: "Hasil per host" };

export default async function Page({ searchParams }: PageProps<"/finance/hosts">) {
  return <HostResultPage params={await searchParams} />;
}
