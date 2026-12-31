import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg p-6">
      <EmptyState title="Halaman tidak ditemukan.">
        <Link href="/overview" className="font-semibold text-accent">
          Kembali ke Beranda
        </Link>
      </EmptyState>
    </main>
  );
}
