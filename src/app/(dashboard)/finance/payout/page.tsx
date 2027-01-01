import type { Metadata } from "next";
import { PayoutPage } from "@/features/finance/PayoutPage";

export const metadata: Metadata = { title: "Pencairan" };

export default async function Page({ searchParams }: PageProps<"/finance/payout">) {
  return <PayoutPage params={await searchParams} />;
}
