import cloudflare from "@cloudflare/oxlint-config";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: [
    ...(cloudflare.ignorePatterns ?? []),
    "**/dist/**",
    "**/.output/**",
    "**/.tanstack/**",
    "**/.cloudflare/**",
    "**/.alchemy/**",
    "**/.turbo/**",
    "**/routeTree.gen.ts",
    "**/migrations/**",
  ],
  options: {
    typeAware: true,
    typeCheck: false,
  },
  overrides: [
    {
      files: ["**/*.tsx"],
      rules: {
        // React JSX event handlers (`onClick={async () => ...}` and UI SDK async Button)
        "@typescript-eslint/no-misused-promises": [
          "error",
          {
            checksVoidReturn: {
              attributes: false,
            },
          },
        ],
      },
    },
  ],
  rules: {
    // Allow Effect-TS generator idioms & intentional empty optionals
    "typescript/no-explicit-any": "error",
  },
});
