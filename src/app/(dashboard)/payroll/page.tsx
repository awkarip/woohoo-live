import type { Metadata } from "next";
import { PayrollPage } from "@/features/payroll/PayrollPage";

export const metadata: Metadata = { title: "Gaji" };

export default async function Page({ searchParams }: PageProps<"/payroll">) {
  return <PayrollPage params={await searchParams} />;
}
