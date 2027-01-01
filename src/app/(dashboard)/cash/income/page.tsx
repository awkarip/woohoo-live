import type { Metadata } from "next";
import { IncomePage } from "@/features/cash/IncomePage";

export const metadata: Metadata = { title: "Uang masuk" };

export default async function Page({ searchParams }: PageProps<"/cash/income">) {
  return <IncomePage params={await searchParams} />;
}
