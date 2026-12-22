import js from "@eslint/js";
import eslintPluginPrettier from "eslint-plugin-prettier/recommended";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", ".vercel", "test-results", "playwright-report"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/test/**", "src/server/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@tanstack/*",
                "@supabase/*",
                "@lovable.dev/*",
                "@playwright/*",
                "drizzle-orm",
                "drizzle-orm/*",
                "postgres",
                "resend",
                "hono",
                "hono/*",
                "@hono/node-server",
              ],
              message:
                "Frontend source files must not import server packages, server modules, or removed legacy frameworks.",
            },
            {
              regex: "(?:^|/)(?:server|api)(?:/|$)",
              message: "Client and shared modules must not import server entry points.",
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      "api/**/*.ts",
      "src/server/**/*.ts",
      "e2e/**/*.ts",
      "drizzle.config.ts",
      "playwright.config.ts",
      "vite.config.ts",
      "vitest.config.ts",
      "src/test/**/*.{ts,tsx}",
    ],
    languageOptions: {
      globals: globals.node,
    },
  },
  eslintPluginPrettier,
);
