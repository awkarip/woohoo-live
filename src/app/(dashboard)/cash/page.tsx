import type { Metadata } from "next";
import { CashPage } from "@/features/cash/CashPage";

export const metadata: Metadata = { title: "Kas" };

export default async function Page({ searchParams }: PageProps<"/cash">) {
  return <CashPage params={await searchParams} />;
}
