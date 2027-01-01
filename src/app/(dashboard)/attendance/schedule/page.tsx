import type { Metadata } from "next";
import { SchedulePage } from "@/features/attendance/SchedulePage";

export const metadata: Metadata = { title: "Jadwal" };

export default async function Page({ searchParams }: PageProps<"/attendance/schedule">) {
  return <SchedulePage params={await searchParams} />;
}
