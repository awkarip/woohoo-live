import type { Metadata } from "next";
import { AllCashPage } from "@/features/cash/AllCashPage";

export const metadata: Metadata = { title: "Kas" };

export default async function Page({ searchParams }: PageProps<"/cash">) {
  return <AllCashPage params={await searchParams} />;
}
