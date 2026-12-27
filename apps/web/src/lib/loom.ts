import { createLoomClient } from "@loom/client";
import type { AppLoomConfig } from "@loom/schema";

export function getApiUrl(): string {
  const fromEnv =
    (typeof process !== "undefined" ? process.env?.LOOM_API_URL : undefined) ||
    (import.meta.env.VITE_LOOM_API_URL as string | undefined);
  return (fromEnv && fromEnv.trim() !== "" ? fromEnv : "http://localhost:8787").replace(
    /\/+$/,
    "",
  );
}

export function getStudioUrl(): string {
  const fromEnv = import.meta.env.VITE_LOOM_STUDIO_URL as string | undefined;
  return (fromEnv && fromEnv.trim() !== "" ? fromEnv : "http://localhost:3001").replace(
    /\/+$/,
    "",
  );
}

export function getLoomClient() {
  return createLoomClient<AppLoomConfig>({
    baseUrl: getApiUrl(),
  });
}

export function renderMarkdownHtml(markdown: string): string {
  return markdown
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/^### (.+)$/gm, '<h3 class="mt-8 mb-3 font-serif text-xl font-semibold text-ink-950">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="mt-10 mb-3 font-serif text-2xl font-semibold text-ink-950">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="mt-10 mb-4 font-serif text-3xl font-semibold text-ink-950">$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-ink-950">$1</strong>')
    .replace(/`([^`]+)`/g, '<code class="rounded bg-linen-200 px-1.5 py-0.5 font-mono text-xs text-indigo-700">$1</code>')
    .replace(/^- (.+)$/gm, '<li class="ml-5 list-disc leading-relaxed">$1</li>')
    .replace(/\n\n/g, '</p><p class="mt-4 leading-8 text-ink-700">');
}
