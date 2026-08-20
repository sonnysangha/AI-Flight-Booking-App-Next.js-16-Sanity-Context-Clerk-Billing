import { defineConfig, globalIgnores } from "eslint/config";
import studio from "@sanity/eslint-config-studio";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const nextFiles = [
  "src/**/*.{js,mjs,cjs,ts,tsx}",
  "e2e/**/*.{js,mjs,cjs,ts,tsx}",
  "eslint.config.mjs",
  "next.config.ts",
  "playwright.config.ts",
  "postcss.config.mjs",
  "sanity.blueprint.ts",
  "vitest.config.ts",
  "vitest.setup.ts",
];

const studioFiles = [
  "sanity/**/*.{js,mjs,cjs,ts,tsx}",
  "sanity.config.ts",
  "sanity.cli.ts",
];

const eslintConfig = defineConfig([
  globalIgnores([
    ".sanity/**",
    ".next/**",
    "build/**",
    "coverage/**",
    "functions/**",
    "node_modules/**",
    "next-env.d.ts",
    "out/**",
    "playwright-report/**",
    "public/studio/static/**",
    "sanity/dist/**",
    "sanity/eslint.config.mjs",
    "test-results/**",
  ]),
  ...nextVitals.map((config) => ({ ...config, files: nextFiles })),
  ...nextTs.map((config) => ({ ...config, files: nextFiles })),
  {
    files: ["src/**/*.{js,mjs,cjs,ts,tsx}"],
    rules: {
      "react/no-unstable-nested-components": ["error", { allowAsProps: true }],
    },
  },
  ...studio.map((config) => ({ ...config, files: studioFiles })),
]);

export default eslintConfig;
