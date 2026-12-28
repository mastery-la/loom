import { getApiUrl } from "./env.ts";

import type {
  ApiKeySummary,
  CollectionEntry,
  EntryData,
  EntryRevision,
  EntryStatus,
  GlobalRecord,
  MediaAsset,
} from "@loom/schema";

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
  readonly _tag = "StudioApiError" as const;
  readonly status: number;
  readonly fields?: Record<string, string>;

  constructor(message: string, status: number, fields?: Record<string, string>) {
    super(message);
    this.name = "StudioApiError";
    this.status = status;
    this.fields = fields;
  }
}

export function isStudioApiError(error: unknown): error is StudioApiError {
  return (
    typeof error === "object" &&
    error !== null &&
    "_tag" in error &&
    error._tag === "StudioApiError"
  );
}

function parseErrorResponse(raw: unknown): {
  readonly message?: string;
  readonly fields?: Record<string, string>;
} {
  if (typeof raw !== "object" || raw === null) {
    return {};
  }
  const message =
    "error" in raw && typeof raw.error === "string"
      ? raw.error
      : "message" in raw && typeof raw.message === "string"
        ? raw.message
        : undefined;

  let fields: Record<string, string> | undefined;
  if ("fields" in raw && typeof raw.fields === "object" && raw.fields !== null) {
    const parsed: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw.fields)) {
      if (typeof v === "string") {
        parsed[k] = v;
      }
    }
    if (Object.keys(parsed).length > 0) {
      fields = parsed;
    }
  }
  return { message, fields };
}

function isApiPayload<T>(value: unknown): value is T {
  return typeof value === "object" && value !== null;
}

function isFormDataBody(body: BodyInit | null | undefined): boolean {
  return typeof body === "object" && body !== null && "append" in body && "getAll" in body;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const baseUrl = typeof window !== "undefined" ? "" : getApiUrl();
  const headers = new Headers(init?.headers);
  if (!isFormDataBody(init?.body) && !headers.has("Content-Type")) {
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
      const parsed = parseErrorResponse(await response.json());
      message = parsed.message ?? message;
      fields = parsed.fields;
    } catch {
      // ignore non-json error body
    }
    throw new StudioApiError(message, response.status, fields);
  }

  const body: unknown = await response.json();
  if (!isApiPayload<T>(body)) {
    throw new StudioApiError("Unexpected empty response from Loom API", 502);
  }
  return body;
}

export function resolveMediaUrl(
  url: string,
  transforms?: { width?: number; height?: number; fit?: string; format?: string },
): string {
  const resolved = url.startsWith("http")
    ? url
    : `${getApiUrl()}${url.startsWith("/") ? "" : "/"}${url}`;
  if (!transforms) {
    return resolved;
  }
  const parsed = new URL(resolved);
  if (transforms.width) {
    parsed.searchParams.set("w", String(transforms.width));
  }
  if (transforms.height) {
    parsed.searchParams.set("h", String(transforms.height));
  }
  if (transforms.fit) {
    parsed.searchParams.set("fit", transforms.fit);
  }
  if (transforms.format) {
    parsed.searchParams.set("f", transforms.format);
  }
  return parsed.toString();
}

export const studioApi = {
  getStats: () => apiFetch<{ readonly stats: StudioStats }>("/api/admin/stats"),
  seedStarter: () => apiFetch<{ readonly seeded: boolean }>("/api/admin/seed", { method: "POST" }),

  listEntries: (
    collection: string,
    params?: { status?: EntryStatus; search?: string; limit?: number },
  ) => {
    const query = new URLSearchParams();
    if (params?.status) {
      query.set("status", params.status);
    }
    if (params?.search) {
      query.set("search", params.search);
    }
    if (params?.limit) {
      query.set("limit", String(params.limit));
    }
    const qs = query.toString();
    return apiFetch<{ readonly entries: Array<CollectionEntry>; readonly total: number }>(
      `/api/admin/collections/${encodeURIComponent(collection)}/entries${qs ? `?${qs}` : ""}`,
    );
  },

  getEntry: (id: string) =>
    apiFetch<{ readonly entry: CollectionEntry }>(`/api/admin/entries/${encodeURIComponent(id)}`),

  createEntry: (
    collection: string,
    payload: {
      readonly title?: string;
      readonly slug?: string;
      readonly status?: EntryStatus;
      readonly data: EntryData;
    },
  ) =>
    apiFetch<{ readonly entry: CollectionEntry }>(
      `/api/admin/collections/${encodeURIComponent(collection)}/entries`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    ),

  updateEntry: (
    id: string,
    payload: {
      readonly title?: string;
      readonly slug?: string;
      readonly status?: EntryStatus;
      readonly data?: EntryData;
    },
  ) =>
    apiFetch<{ readonly entry: CollectionEntry }>(`/api/admin/entries/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteEntry: (id: string) =>
    apiFetch<{ readonly deleted: boolean }>(`/api/admin/entries/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  listRevisions: (entryId: string) =>
    apiFetch<{ readonly revisions: Array<EntryRevision> }>(
      `/api/admin/entries/${encodeURIComponent(entryId)}/revisions`,
    ),

  restoreRevision: (entryId: string, revisionId: string) =>
    apiFetch<{ readonly entry: CollectionEntry }>(
      `/api/admin/entries/${encodeURIComponent(entryId)}/revisions/${encodeURIComponent(revisionId)}/restore`,
      { method: "POST" },
    ),

  getGlobal: (slug: string) =>
    apiFetch<{ readonly global: GlobalRecord }>(`/api/admin/globals/${encodeURIComponent(slug)}`),

  saveGlobal: (slug: string, data: EntryData) =>
    apiFetch<{ readonly global: GlobalRecord }>(`/api/admin/globals/${encodeURIComponent(slug)}`, {
      method: "PUT",
      body: JSON.stringify({ data }),
    }),

  listMedia: (search?: string) => {
    const qs = search ? `?search=${encodeURIComponent(search)}` : "";
    return apiFetch<{ readonly assets: Array<MediaAsset> }>(`/api/admin/media${qs}`);
  },

  uploadMedia: (file: File, options?: { alt?: string; folder?: string }) => {
    const formData = new FormData();
    formData.append("file", file);
    if (options?.alt) {
      formData.append("alt", options.alt);
    }
    if (options?.folder) {
      formData.append("folder", options.folder);
    }
    return apiFetch<{ readonly asset: MediaAsset }>("/api/admin/media", {
      method: "POST",
      body: formData,
    });
  },

  updateMedia: (id: string, payload: { readonly alt?: string; readonly folder?: string }) =>
    apiFetch<{ readonly asset: MediaAsset }>(`/api/admin/media/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteMedia: (id: string) =>
    apiFetch<{ readonly deleted: boolean }>(`/api/admin/media/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  listApiKeys: () => apiFetch<{ readonly keys: Array<ApiKeySummary> }>("/api/admin/api-keys"),

  createApiKey: (payload: { readonly name: string; readonly scopes: Array<string> }) =>
    apiFetch<{ readonly key: ApiKeySummary; readonly secret: string }>("/api/admin/api-keys", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  revokeApiKey: (id: string) =>
    apiFetch<{ readonly revoked: boolean }>(`/api/admin/api-keys/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};
