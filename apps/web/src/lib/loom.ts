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

export function renderMarkdownHtml(markdown: string): string {
  return markdown
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll(
      /^### (.+)$/gm,
      '<h3 class="mt-8 mb-3 font-serif text-xl font-semibold text-ink-950">$1</h3>',
    )
    .replaceAll(
      /^## (.+)$/gm,
      '<h2 class="mt-10 mb-3 font-serif text-2xl font-semibold text-ink-950">$1</h2>',
    )
    .replaceAll(
      /^# (.+)$/gm,
      '<h1 class="mt-10 mb-4 font-serif text-3xl font-semibold text-ink-950">$1</h1>',
    )
    .replaceAll(
      /^> (.+)$/gm,
      '<blockquote class="my-6 border-l-2 border-indigo-600/50 pl-4 font-serif text-lg text-ink-700 italic">$1</blockquote>',
    )
    .replaceAll(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-ink-950">$1</strong>')
    .replaceAll(/\*(.+?)\*/g, '<em class="italic">$1</em>')
    .replaceAll(
      /`([^`]+)`/g,
      '<code class="rounded bg-linen-200 px-1.5 py-0.5 font-mono text-xs text-indigo-700">$1</code>',
    )
    .replaceAll(/^- (.+)$/gm, '<li class="ml-5 list-disc leading-relaxed">$1</li>')
    .replaceAll("\n\n", '</p><p class="mt-4 leading-8 text-ink-700">');
}
