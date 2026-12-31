import type { Metadata } from "next";
import { RosterPage } from "@/features/roster/RosterPage";

export const metadata: Metadata = { title: "Host & Akun" };

export default async function Page({ searchParams }: PageProps<"/roster">) {
  return <RosterPage params={await searchParams} />;
}
