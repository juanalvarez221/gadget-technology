import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{js,jsx,ts,tsx}", "e2e/**/*.{js,jsx,ts,tsx}", "tests/**/*.{js,jsx,ts,tsx}", "vitest.setup.ts", "vitest.config.mts", "playwright.config.ts"],
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "test-results/**",
    "playwright-report/**",
    "next-env.d.ts",
    ".agents/**",
    ".cursor/**",
    "public/**",
    "scripts/**",
    "supabase/**",
    "docs/**",
    "node_modules/**",
    "lint-report.tmp.json",
  ]),
]);

export default eslintConfig;
