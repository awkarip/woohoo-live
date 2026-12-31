import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Aturan di sini menjaga isi AGENTS.md secara otomatis.
const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/ban-ts-comment": "error",
      "no-console": ["error", { allow: ["error", "warn"] }],
      "no-alert": "error",
      "no-empty": ["error", { allowEmptyCatch: false }],
      "max-lines": ["error", { max: 400 }],
    },
  },
  {
    files: ["src/domain/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: ["react", "next/*", "@/app/*", "@/features/*", "@/data/*", "@/components/*"] }],
    },
  },
  {
    files: ["src/data/**/*.ts"],
    rules: { "no-restricted-imports": ["error", { patterns: ["@/app/*", "@/features/*", "@/components/*"] }] },
  },
  {
    files: ["src/components/**/*.tsx", "src/lib/**/*.ts"],
    rules: { "no-restricted-imports": ["error", { patterns: ["@/app/*", "@/features/*"] }] },
  },
  {
    // Fitur tidak boleh saling mengimpor. Isi satu fitur diimpor lewat path relatif.
    files: ["src/features/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["@/features/*", "../../*", "@/app/*"], message: "Pindahkan yang dipakai bersama ke src/components, src/lib, atau src/domain." }] },
      ],
    },
  },
  {
    // Rute hanya menyambungkan alamat ke fitur.
    files: ["src/app/**/*.{ts,tsx}"],
    rules: {
      "max-lines": ["error", { max: 40 }],
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["@/data/*", "@/domain/*"], message: "Isi halaman ditulis di src/features, bukan di rute." }] },
      ],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;