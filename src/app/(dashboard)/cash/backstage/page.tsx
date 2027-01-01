import type { Metadata } from "next";
import { BackstagePage } from "@/features/cash/BackstagePage";

export const metadata: Metadata = { title: "Data Backstage" };

export default async function Page({ searchParams }: PageProps<"/cash/backstage">) {
  return <BackstagePage params={await searchParams} />;
}
