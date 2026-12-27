import type {
  CollectionEntry,
  EntryStatus,
  GlobalRecord,
  InferCollectionData,
  InferGlobalData,
  LoomConfig,
  MediaAsset,
  MediaReference,
} from "@loom/schema";

export interface LoomClientOptions {
  readonly baseUrl: string;
  readonly apiKey?: string;
  readonly fetch?: typeof globalThis.fetch;
}

export interface ListEntriesOptions {
  readonly status?: EntryStatus;
  readonly search?: string;
  readonly limit?: number;
  readonly offset?: number;
  readonly preview?: boolean;
}

export interface ImageTransformOptions {
  readonly width?: number;
  readonly height?: number;
  readonly fit?: "scale-down" | "contain" | "cover" | "crop" | "pad";
  readonly format?: "auto" | "webp" | "avif" | "jpeg" | "png";
  readonly quality?: number;
}

export class LoomClientError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "LoomClientError";
    this.status = status;
    this.code = code;
  }
}

export function createLoomClient<TConfig extends LoomConfig>(options: LoomClientOptions) {
  const baseUrl = options.baseUrl.replace(/\/+$/, "");
  const fetcher = options.fetch ?? globalThis.fetch.bind(globalThis);

  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const headers = new Headers(init?.headers);
    headers.set("Accept", "application/json");
    if (options.apiKey) {
      headers.set("Authorization", `Bearer ${options.apiKey}`);
    }

    const response = await fetcher(`${baseUrl}${path}`, {
      ...init,
      headers,
    });

    if (!response.ok) {
      let message = `Loom API request failed (${response.status})`;
      let code: string | undefined;
      try {
        const body = (await response.json()) as { error?: string; message?: string; code?: string };
        message = body.message ?? body.error ?? message;
        code = body.code;
      } catch {
        // ignore JSON parse errors on error bodies
      }
      throw new LoomClientError(message, response.status, code);
    }

    return (await response.json()) as T;
  }

  return {
    collection<K extends keyof TConfig["collections"] & string>(slug: K) {
      type Data = InferCollectionData<TConfig["collections"][K]>;

      return {
        async list(params?: ListEntriesOptions): Promise<{
          readonly entries: CollectionEntry<Data>[];
          readonly total: number;
        }> {
          const query = new URLSearchParams();
          if (params?.status) query.set("status", params.status);
          if (params?.search) query.set("search", params.search);
          if (params?.limit !== undefined) query.set("limit", String(params.limit));
          if (params?.offset !== undefined) query.set("offset", String(params.offset));
          if (params?.preview) query.set("preview", "true");
          const qs = query.toString();
          return request(`/api/content/${encodeURIComponent(slug)}${qs ? `?${qs}` : ""}`);
        },

        async bySlug(
          entrySlug: string,
          params?: { readonly preview?: boolean },
        ): Promise<CollectionEntry<Data> | null> {
          const qs = params?.preview ? "?preview=true" : "";
          try {
            const res = await request<{ entry: CollectionEntry<Data> }>(
              `/api/content/${encodeURIComponent(slug)}/${encodeURIComponent(entrySlug)}${qs}`,
            );
            return res.entry;
          } catch (error) {
            if (error instanceof LoomClientError && error.status === 404) {
              return null;
            }
            throw error;
          }
        },
      };
    },

    global<K extends keyof TConfig["globals"] & string>(slug: K) {
      type Data = InferGlobalData<TConfig["globals"][K]>;

      return {
        async get(): Promise<GlobalRecord<Data> | null> {
          try {
            const res = await request<{ global: GlobalRecord<Data> }>(
              `/api/globals/${encodeURIComponent(slug)}`,
            );
            return res.global;
          } catch (error) {
            if (error instanceof LoomClientError && error.status === 404) {
              return null;
            }
            throw error;
          }
        },
      };
    },

    media: {
      url(asset: MediaAsset | MediaReference | string, transforms?: ImageTransformOptions): string {
        const rawUrl = typeof asset === "string" ? asset : asset.url;
        const resolved = rawUrl.startsWith("http")
          ? rawUrl
          : `${baseUrl}${rawUrl.startsWith("/") ? "" : "/"}${rawUrl}`;

        if (!transforms) return resolved;

        const url = new URL(resolved);
        if (transforms.width) url.searchParams.set("w", String(transforms.width));
        if (transforms.height) url.searchParams.set("h", String(transforms.height));
        if (transforms.fit) url.searchParams.set("fit", transforms.fit);
        if (transforms.format) url.searchParams.set("f", transforms.format);
        if (transforms.quality) url.searchParams.set("q", String(transforms.quality));
        return url.toString();
      },
    },
  };
}
