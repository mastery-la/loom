import type {
  ApiKeySummary,
  CollectionEntry,
  EntryRevision,
  EntryStatus,
  GlobalRecord,
  MediaAsset,
} from "@loom/schema";
import { getApiUrl } from "./env.ts";

export interface StudioStats {
  readonly totalEntries: number;
  readonly publishedEntries: number;
  readonly draftEntries: number;
  readonly mediaCount: number;
  readonly apiKeyCount: number;
  readonly collections: ReadonlyArray<{
    readonly slug: string;
    readonly label: string;
    readonly total: number;
    readonly published: number;
    readonly drafts: number;
  }>;
  readonly recentEntries: ReadonlyArray<CollectionEntry>;
}

export class StudioApiError extends Error {
  readonly status: number;
  readonly fields?: Record<string, string>;

  constructor(message: string, status: number, fields?: Record<string, string>) {
    super(message);
    this.name = "StudioApiError";
    this.status = status;
    this.fields = fields;
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const baseUrl = getApiUrl();
  const headers = new Headers(init?.headers);
  if (!(init?.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    credentials: "include",
    headers,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let fields: Record<string, string> | undefined;
    try {
      const data = (await response.json()) as {
        error?: string;
        message?: string;
        fields?: Record<string, string>;
      };
      message = data.error ?? data.message ?? message;
      fields = data.fields;
    } catch {
      // ignore non-json error body
    }
    throw new StudioApiError(message, response.status, fields);
  }

  return (await response.json()) as T;
}

export function resolveMediaUrl(
  url: string,
  transforms?: { width?: number; height?: number; fit?: string; format?: string },
): string {
  const resolved = url.startsWith("http")
    ? url
    : `${getApiUrl()}${url.startsWith("/") ? "" : "/"}${url}`;
  if (!transforms) return resolved;
  const parsed = new URL(resolved);
  if (transforms.width) parsed.searchParams.set("w", String(transforms.width));
  if (transforms.height) parsed.searchParams.set("h", String(transforms.height));
  if (transforms.fit) parsed.searchParams.set("fit", transforms.fit);
  if (transforms.format) parsed.searchParams.set("f", transforms.format);
  return parsed.toString();
}

export const studioApi = {
  getStats: () => apiFetch<{ stats: StudioStats }>("/api/admin/stats"),
  seedStarter: () => apiFetch<{ seeded: boolean }>("/api/admin/seed", { method: "POST" }),

  listEntries: (
    collection: string,
    params?: { status?: EntryStatus; search?: string; limit?: number },
  ) => {
    const query = new URLSearchParams();
    if (params?.status) query.set("status", params.status);
    if (params?.search) query.set("search", params.search);
    if (params?.limit) query.set("limit", String(params.limit));
    const qs = query.toString();
    return apiFetch<{ entries: CollectionEntry[]; total: number }>(
      `/api/admin/collections/${encodeURIComponent(collection)}/entries${qs ? `?${qs}` : ""}`,
    );
  },

  getEntry: (id: string) =>
    apiFetch<{ entry: CollectionEntry }>(`/api/admin/entries/${encodeURIComponent(id)}`),

  createEntry: (
    collection: string,
    payload: {
      title?: string;
      slug?: string;
      status?: EntryStatus;
      data: Record<string, unknown>;
    },
  ) =>
    apiFetch<{ entry: CollectionEntry }>(
      `/api/admin/collections/${encodeURIComponent(collection)}/entries`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    ),

  updateEntry: (
    id: string,
    payload: {
      title?: string;
      slug?: string;
      status?: EntryStatus;
      data?: Record<string, unknown>;
    },
  ) =>
    apiFetch<{ entry: CollectionEntry }>(`/api/admin/entries/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteEntry: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/admin/entries/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  listRevisions: (entryId: string) =>
    apiFetch<{ revisions: EntryRevision[] }>(
      `/api/admin/entries/${encodeURIComponent(entryId)}/revisions`,
    ),

  restoreRevision: (entryId: string, revisionId: string) =>
    apiFetch<{ entry: CollectionEntry }>(
      `/api/admin/entries/${encodeURIComponent(entryId)}/revisions/${encodeURIComponent(revisionId)}/restore`,
      { method: "POST" },
    ),

  getGlobal: (slug: string) =>
    apiFetch<{ global: GlobalRecord }>(`/api/admin/globals/${encodeURIComponent(slug)}`),

  saveGlobal: (slug: string, data: Record<string, unknown>) =>
    apiFetch<{ global: GlobalRecord }>(`/api/admin/globals/${encodeURIComponent(slug)}`, {
      method: "PUT",
      body: JSON.stringify({ data }),
    }),

  listMedia: (search?: string) => {
    const qs = search ? `?search=${encodeURIComponent(search)}` : "";
    return apiFetch<{ assets: MediaAsset[] }>(`/api/admin/media${qs}`);
  },

  uploadMedia: (file: File, options?: { alt?: string; folder?: string }) => {
    const formData = new FormData();
    formData.append("file", file);
    if (options?.alt) formData.append("alt", options.alt);
    if (options?.folder) formData.append("folder", options.folder);
    return apiFetch<{ asset: MediaAsset }>("/api/admin/media", {
      method: "POST",
      body: formData,
    });
  },

  updateMedia: (id: string, payload: { alt?: string; folder?: string }) =>
    apiFetch<{ asset: MediaAsset }>(`/api/admin/media/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteMedia: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/admin/media/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  listApiKeys: () => apiFetch<{ keys: ApiKeySummary[] }>("/api/admin/api-keys"),

  createApiKey: (payload: { name: string; scopes: string[] }) =>
    apiFetch<{ key: ApiKeySummary; secret: string }>("/api/admin/api-keys", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  revokeApiKey: (id: string) =>
    apiFetch<{ revoked: boolean }>(`/api/admin/api-keys/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};
