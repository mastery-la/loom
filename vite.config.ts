import cloudflare from "@cloudflare/oxlint-config/vite-plus";
import { defineConfig } from "vite-plus";

export default defineConfig({
  lint: {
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
      ".agents/skills/**",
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
      "typescript/no-explicit-any": "error",
    },
  },
  fmt: {
    printWidth: 100,
    semi: true,
    singleQuote: false,
    trailingComma: "all",
    sortImports: {
      groups: ["builtin", "external", "internal", ["parent", "sibling", "index"], "type"],
    },
    sortTailwindcss: {
      functions: ["cn", "clsx"],
    },
    ignorePatterns: [
      "**/dist/**",
      "**/.output/**",
      "**/.tanstack/**",
      "**/.cloudflare/**",
      "**/.alchemy/**",
      "**/.turbo/**",
      "**/routeTree.gen.ts",
      "**/migrations/**",
      ".agents/skills/**",
      "pnpm-lock.yaml",
    ],
  },
  test: {
    include: ["packages/**/*.test.ts", "apps/**/*.test.ts"],
  },
  staged: {
    "*": "vp check --fix",
  },
});
