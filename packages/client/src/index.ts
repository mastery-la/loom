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
  readonly _tag = "LoomClientError" as const;
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "LoomClientError";
    this.status = status;
    this.code = code;
  }
}

export function isLoomClientError(error: unknown): error is LoomClientError {
  return (
    typeof error === "object" &&
    error !== null &&
    "_tag" in error &&
    error._tag === "LoomClientError"
  );
}

function readErrorBody(body: unknown): { readonly message?: string; readonly code?: string } {
  if (typeof body !== "object" || body === null) {
    return {};
  }
  const message =
    "message" in body && typeof body.message === "string"
      ? body.message
      : "error" in body && typeof body.error === "string"
        ? body.error
        : undefined;
  const code = "code" in body && typeof body.code === "string" ? body.code : undefined;
  return { message, code };
}

function isValidatedSchemaRecord<TData extends object>(value: object): value is TData {
  return !Array.isArray(value);
}

function decodeEntry<TData extends object>(raw: unknown): CollectionEntry<TData> {
  if (
    typeof raw !== "object" ||
    raw === null ||
    !("id" in raw) ||
    typeof raw.id !== "string" ||
    !("collection" in raw) ||
    typeof raw.collection !== "string" ||
    !("slug" in raw) ||
    typeof raw.slug !== "string" ||
    !("title" in raw) ||
    typeof raw.title !== "string" ||
    !("status" in raw) ||
    (raw.status !== "draft" && raw.status !== "published" && raw.status !== "archived") ||
    !("data" in raw) ||
    typeof raw.data !== "object" ||
    raw.data === null ||
    !isValidatedSchemaRecord<TData>(raw.data) ||
    !("createdAt" in raw) ||
    typeof raw.createdAt !== "string" ||
    !("updatedAt" in raw) ||
    typeof raw.updatedAt !== "string"
  ) {
    throw new LoomClientError("Malformed entry payload from Loom API", 502);
  }
  const publishedAt =
    "publishedAt" in raw && typeof raw.publishedAt === "string" ? raw.publishedAt : null;
  const createdBy = "createdBy" in raw && typeof raw.createdBy === "string" ? raw.createdBy : null;
  const updatedBy = "updatedBy" in raw && typeof raw.updatedBy === "string" ? raw.updatedBy : null;
  return {
    id: raw.id,
    collection: raw.collection,
    slug: raw.slug,
    title: raw.title,
    status: raw.status,
    data: raw.data,
    publishedAt,
    createdBy,
    updatedBy,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export function createLoomClient<TConfig extends LoomConfig>(options: LoomClientOptions) {
  const baseUrl = options.baseUrl.replace(/\/+$/, "");
  const fetcher = options.fetch ?? globalThis.fetch.bind(globalThis);

  async function request<T>(
    path: string,
    decode: (raw: unknown) => T,
    init?: RequestInit,
  ): Promise<T> {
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
        const parsed = readErrorBody(await response.json());
        message = parsed.message ?? message;
        code = parsed.code;
      } catch {
        // ignore JSON parse errors on error bodies
      }
      throw new LoomClientError(message, response.status, code);
    }

    const raw: unknown = await response.json();
    return decode(raw);
  }

  return {
    collection<K extends keyof TConfig["collections"] & string>(slug: K) {
      type Data = InferCollectionData<TConfig["collections"][K]>;

      return {
        async list(params?: ListEntriesOptions): Promise<{
          readonly entries: Array<CollectionEntry<Data>>;
          readonly total: number;
        }> {
          const query = new URLSearchParams();
          if (params?.status) {
            query.set("status", params.status);
          }
          if (params?.search) {
            query.set("search", params.search);
          }
          if (params?.limit !== undefined) {
            query.set("limit", String(params.limit));
          }
          if (params?.offset !== undefined) {
            query.set("offset", String(params.offset));
          }
          if (params?.preview) {
            query.set("preview", "true");
          }
          const qs = query.toString();
          return request(`/api/content/${encodeURIComponent(slug)}${qs ? `?${qs}` : ""}`, (raw) => {
            if (
              typeof raw !== "object" ||
              raw === null ||
              !("entries" in raw) ||
              !Array.isArray(raw.entries) ||
              !("total" in raw) ||
              typeof raw.total !== "number"
            ) {
              throw new LoomClientError("Malformed collection list response", 502);
            }
            return {
              entries: raw.entries.map((item) => decodeEntry<Data>(item)),
              total: raw.total,
            };
          });
        },

        async bySlug(
          entrySlug: string,
          params?: { readonly preview?: boolean },
        ): Promise<CollectionEntry<Data> | null> {
          const qs = params?.preview ? "?preview=true" : "";
          try {
            return await request(
              `/api/content/${encodeURIComponent(slug)}/${encodeURIComponent(entrySlug)}${qs}`,
              (raw) => {
                if (typeof raw !== "object" || raw === null || !("entry" in raw)) {
                  throw new LoomClientError("Malformed entry response", 502);
                }
                return decodeEntry<Data>(raw.entry);
              },
            );
          } catch (error) {
            if (isLoomClientError(error) && error.status === 404) {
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
            return await request(`/api/globals/${encodeURIComponent(slug)}`, (raw) => {
              if (
                typeof raw !== "object" ||
                raw === null ||
                !("global" in raw) ||
                typeof raw.global !== "object" ||
                raw.global === null ||
                !("slug" in raw.global) ||
                typeof raw.global.slug !== "string" ||
                !("data" in raw.global) ||
                typeof raw.global.data !== "object" ||
                raw.global.data === null ||
                !isValidatedSchemaRecord<Data>(raw.global.data) ||
                !("updatedAt" in raw.global) ||
                typeof raw.global.updatedAt !== "string"
              ) {
                throw new LoomClientError("Malformed global response", 502);
              }
              const updatedBy =
                "updatedBy" in raw.global && typeof raw.global.updatedBy === "string"
                  ? raw.global.updatedBy
                  : null;
              return {
                slug: raw.global.slug,
                data: raw.global.data,
                updatedBy,
                updatedAt: raw.global.updatedAt,
              };
            });
          } catch (error) {
            if (isLoomClientError(error) && error.status === 404) {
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

        if (!transforms) {
          return resolved;
        }

        const url = new URL(resolved);
        if (transforms.width) {
          url.searchParams.set("w", String(transforms.width));
        }
        if (transforms.height) {
          url.searchParams.set("h", String(transforms.height));
        }
        if (transforms.fit) {
          url.searchParams.set("fit", transforms.fit);
        }
        if (transforms.format) {
          url.searchParams.set("f", transforms.format);
        }
        if (transforms.quality) {
          url.searchParams.set("q", String(transforms.quality));
        }
        return url.toString();
      },
    },
  };
}
