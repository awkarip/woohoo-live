import type { Metadata } from "next";
import { SessionsPage } from "@/features/sessions/SessionsPage";

export const metadata: Metadata = { title: "Input Live" };

export default async function Page({ searchParams }: PageProps<"/sessions">) {
  return <SessionsPage params={await searchParams} />;
}
