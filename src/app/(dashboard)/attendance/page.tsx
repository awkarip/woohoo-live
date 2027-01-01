import type { Metadata } from "next";
import { AttendancePage } from "@/features/attendance/AttendancePage";

export const metadata: Metadata = { title: "Absensi" };

export default async function Page({ searchParams }: PageProps<"/attendance">) {
  return <AttendancePage params={await searchParams} />;
}
