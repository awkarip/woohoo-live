import type { Metadata } from "next";
import { LogoutButton } from "@/components/LogoutButton";

export const metadata: Metadata = { title: "Belum punya akses" };

export default function NoAccessPage() {
  return (
    <>
      <h1 className="text-xl font-bold">Belum punya akses</h1>
      <p className="mt-1 mb-5 text-muted">
        Akun ini belum terdaftar di agensi mana pun, atau sudah dinonaktifkan. Hubungi owner agensimu.
      </p>
      <LogoutButton />
    </>
  );
}
