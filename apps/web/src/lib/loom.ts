import { createLoomClient } from "@loom/client";

import type { AppLoomConfig } from "@loom/schema";

export function getApiUrl(): string {
  const fromEnv =
    (typeof process !== "undefined" ? process.env?.LOOM_API_URL : undefined) ||
    import.meta.env.VITE_LOOM_API_URL;
  return (fromEnv && fromEnv.trim() !== "" ? fromEnv : "http://localhost:8787").replace(/\/+$/, "");
}

export function getStudioUrl(): string {
  const fromEnv = import.meta.env.VITE_LOOM_STUDIO_URL;
  return (fromEnv && fromEnv.trim() !== "" ? fromEnv : "http://localhost:3001").replace(/\/+$/, "");
}

export function getLoomClient() {
  return createLoomClient<AppLoomConfig>({
    baseUrl: getApiUrl(),
  });
}

export function formatEditorialDate(value?: string | null): string | null {
  if (!value) {
    return null;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function renderMarkdownHtml(markdown: string): string {
  return markdown
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll(
      /^### (.+)$/gm,
      '<h3 class="mt-9 mb-3 font-serif text-xl font-medium tracking-[-0.015em] text-ink-900">$1</h3>',
    )
    .replaceAll(
      /^## (.+)$/gm,
      '<h2 class="mt-11 mb-3 font-serif text-2xl font-medium tracking-[-0.02em] text-ink-900">$1</h2>',
    )
    .replaceAll(
      /^# (.+)$/gm,
      '<h1 class="mt-12 mb-4 font-serif text-3xl font-medium tracking-[-0.025em] text-ink-900">$1</h1>',
    )
    .replaceAll(
      /^> (.+)$/gm,
      '<blockquote class="my-7 border-l border-ink-900 pl-5 font-serif text-[1.1875rem] leading-8 text-ink-700 italic">$1</blockquote>',
    )
    .replaceAll(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-ink-900">$1</strong>')
    .replaceAll(/\*(.+?)\*/g, '<em class="italic">$1</em>')
    .replaceAll(
      /`([^`]+)`/g,
      '<code class="bg-wash px-1.5 py-0.5 font-mono text-[0.82em] text-ink-900">$1</code>',
    )
    .replaceAll(/^- (.+)$/gm, '<li class="ml-5 list-disc leading-[1.8]">$1</li>')
    .replaceAll(
      "\n\n",
      '</p><p class="mt-5 font-serif text-[1.125rem] leading-[1.8] text-ink-700">',
    );
}
