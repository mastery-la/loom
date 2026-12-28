import { createLoomClient } from "@loom/client";

import type { AppLoomConfig } from "@loom/schema";

interface ServiceFetcher {
  readonly fetch: (input: Request) => Promise<Response>;
}

function isServiceFetcher(value: unknown): value is ServiceFetcher {
  return (
    typeof value === "object" &&
    value !== null &&
    "fetch" in value &&
    typeof value.fetch === "function"
  );
}

async function getServerApiBinding(): Promise<ServiceFetcher | null> {
  if (!import.meta.env.SSR) {
    return null;
  }
  try {
    const mod: unknown = await import("cloudflare:workers");
    if (typeof mod === "object" && mod !== null && "env" in mod) {
      const workerEnv: unknown = mod.env;
      if (
        typeof workerEnv === "object" &&
        workerEnv !== null &&
        "API" in workerEnv &&
        isServiceFetcher(workerEnv.API)
      ) {
        return workerEnv.API;
      }
    }
  } catch {
    // Non-Cloudflare runtime fallback
  }
  return null;
}

const serverAwareFetch: typeof globalThis.fetch = async (input, init) => {
  if (import.meta.env.SSR) {
    const binding = await getServerApiBinding();
    if (binding) {
      return binding.fetch(new Request(input, init));
    }
  }
  return globalThis.fetch(input, init);
};

export function getApiUrl(): string {
  const fromEnv =
    (typeof process !== "undefined" ? process.env?.LOOM_API_URL : undefined) ||
    import.meta.env.VITE_LOOM_API_URL;
  return (fromEnv && fromEnv.trim() !== "" ? fromEnv : "http://localhost:8787").replace(/\/+$/, "");
}

export function getStudioUrl(): string | null {
  const fromEnv = import.meta.env.VITE_LOOM_STUDIO_URL;
  if (fromEnv && fromEnv.trim() !== "") {
    return fromEnv.replace(/\/+$/, "");
  }
  if (import.meta.env.DEV) {
    return "http://localhost:1338";
  }
  return null;
}

export function getLoomClient() {
  return createLoomClient<AppLoomConfig>({
    baseUrl: getApiUrl(),
    fetch: serverAwareFetch,
  });
}

const utcDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const localDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
});

export function formatEditorialDate(value?: string | null): string | null {
  if (!value) {
    return null;
  }
  const trimmed = value.trim();
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);
  const parsed = new Date(dateOnly ? `${trimmed}T00:00:00Z` : trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return dateOnly ? utcDateFormatter.format(parsed) : localDateFormatter.format(parsed);
}

const CATEGORY_LABELS: Record<string, string> = {
  craft: "Craft & Design",
  engineering: "Engineering",
  announcements: "Announcements",
  notes: "Field Notes",
};

export function formatCategoryLabel(category?: string | null): string | null {
  if (!category) {
    return null;
  }
  return CATEGORY_LABELS[category] ?? `${category.slice(0, 1).toUpperCase()}${category.slice(1)}`;
}

export function renderMarkdownHtml(markdown: string): string {
  return markdown
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll(
      /^### (.+)$/gm,
      '<h3 class="mt-9 mb-3 scroll-mt-8 font-serif text-xl font-medium tracking-[-0.015em] text-ink-900 text-balance">$1</h3>',
    )
    .replaceAll(
      /^## (.+)$/gm,
      '<h2 class="mt-11 mb-3 scroll-mt-8 font-serif text-2xl font-medium tracking-[-0.02em] text-ink-900 text-balance">$1</h2>',
    )
    .replaceAll(
      /^# (.+)$/gm,
      '<h1 class="mt-12 mb-4 scroll-mt-8 font-serif text-3xl font-medium tracking-[-0.025em] text-ink-900 text-balance">$1</h1>',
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
