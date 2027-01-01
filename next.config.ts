import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

const nextConfig: NextConfig = {
  // Laporan host membawa tiga foto sekaligus, masing-masing di bawah 900 KB.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  devIndicators: { position: "bottom-right" },
  // Folder induk bukan bagian dari proyek ini.
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
};

export default nextConfig;