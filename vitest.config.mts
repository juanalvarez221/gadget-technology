import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    globals: false,
    css: false,
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      include: ["src/lib/**/*.{ts,tsx}"],
      exclude: [
        "src/lib/**/*.d.ts",
        "src/lib/animations.ts",
        "src/lib/use*.ts",
        "src/lib/cartToast.tsx",
      ],
      thresholds: {
        statements: 20,
        lines: 20,
        functions: 15,
        branches: 15,
      },
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "jsdom",
          setupFiles: ["./vitest.setup.ts"],
          include: ["src/**/*.test.{ts,tsx}", "tests/unit/**/*.test.{ts,tsx}"],
          exclude: ["tests/integration/**", "e2e/**", "node_modules/**"],
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          environment: "node",
          setupFiles: ["./vitest.setup.ts"],
          include: ["tests/integration/**/*.test.{ts,tsx}"],
          exclude: ["e2e/**", "node_modules/**"],
        },
      },
    ],
  },
  resolve: {
    alias: {
      "@": path.join(root, "src"),
    },
  },
});
