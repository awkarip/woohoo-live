import { globSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { ROUTES } from "./routes";

it("daftar alamat sama dengan rute yang ada di src/app", () => {
  const app = fileURLToPath(new URL("../app/", import.meta.url));
  const existing = globSync("**/{page.tsx,route.ts}", { cwd: app })
    .map((file) => file.replaceAll("\\", "/").replace(/\([^)]*\)\//g, "").replace(/\/\[[^\]]+\]/g, "").replace(/\/?(page\.tsx|route\.ts)$/, ""))
    // Halaman depan hanya mengalihkan ke Beranda.
    .filter((path) => path !== "")
    .map((path) => `/${path}`);
  // Halaman daftar dan halaman rinciannya memakai alamat awal yang sama.
  expect([...new Set(existing)].sort()).toEqual(Object.values(ROUTES).sort());
});
