import type { Metadata } from "next";
import { ExpensePage } from "@/features/cash/ExpensePage";

export const metadata: Metadata = { title: "Uang keluar" };

export default async function Page({ searchParams }: PageProps<"/cash/expense">) {
  return <ExpensePage params={await searchParams} />;
}
