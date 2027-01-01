import type { Metadata } from "next";
import { cookies } from "next/headers";
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import { APP_NAME } from "@/lib/app-name";
import { THEME_COOKIE } from "@/lib/preferences";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s | ${APP_NAME}` },
  description: "Pencatatan live dan kas untuk agensi",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const isDark = (await cookies()).get(THEME_COOKIE)?.value === "dark";
  return (
    <html lang="id" data-theme={isDark ? "dark" : "light"}>
      <body>{children}</body>
    </html>
  );
}
