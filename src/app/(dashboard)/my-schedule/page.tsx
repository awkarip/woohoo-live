import type { Metadata } from "next";
import { MySchedulePage } from "@/features/my-schedule/MySchedulePage";

export const metadata: Metadata = { title: "Jadwal saya" };

export default async function Page({ searchParams }: PageProps<"/my-schedule">) {
  return <MySchedulePage params={await searchParams} />;
}
