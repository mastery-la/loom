import { describe, expect, it, vi } from "vite-plus/test";

import { createLoomClient, isLoomClientError } from "./index.ts";

import type { AppLoomConfig } from "@loom/schema";

describe("createLoomClient", () => {
  it("lists collection entries with query parameters and Authorization header", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          entries: [
            {
              id: "post-1",
              collection: "posts",
              slug: "hello-loom",
              title: "Hello Loom",
              status: "published",
              data: {
                title: "Hello Loom",
                slug: "hello-loom",
                excerpt: "Intro",
                body: "Body copy",
              },
              publishedAt: "2026-12-27T00:00:00.000Z",
              createdBy: null,
              updatedBy: null,
              createdAt: "2026-12-27T00:00:00.000Z",
              updatedAt: "2026-12-27T00:00:00.000Z",
            },
          ],
          total: 1,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const client = createLoomClient<AppLoomConfig>({
      baseUrl: "https://api.example.com/",
      apiKey: "loom_live_secret",
      fetch: fetchMock,
    });

    const result = await client.collection("posts").list({ limit: 10, preview: true });
    expect(result.total).toBe(1);
    expect(result.entries[0]?.data.title).toBe("Hello Loom");

    const [calledUrl, calledInit] = fetchMock.mock.calls[0] ?? [];
    expect(calledUrl).toBe("https://api.example.com/api/content/posts?limit=10&preview=true");
    expect(new Headers(calledInit?.headers).get("Authorization")).toBe("Bearer loom_live_secret");
  });

  it("returns null on 404 for bySlug and throws LoomClientError on 500", async () => {
    const notFoundFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ error: "Not found" }), { status: 404 }));

    const client404 = createLoomClient<AppLoomConfig>({
      baseUrl: "https://api.example.com",
      fetch: notFoundFetch,
    });
    expect(await client404.collection("pages").bySlug("missing")).toBeNull();

    const errorFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ error: "Internal failure", code: "DatabaseError" }), {
        status: 500,
      }),
    );
    const client500 = createLoomClient<AppLoomConfig>({
      baseUrl: "https://api.example.com",
      fetch: errorFetch,
    });

    try {
      await client500.collection("pages").bySlug("broken");
      expect.unreachable("Expected LoomClientError");
    } catch (error) {
      expect(isLoomClientError(error)).toBe(true);
      if (isLoomClientError(error)) {
        expect(error.status).toBe(500);
        expect(error.code).toBe("DatabaseError");
      }
    }
  });

  it("builds Cloudflare Images transform URLs", () => {
    const client = createLoomClient<AppLoomConfig>({ baseUrl: "https://api.example.com" });
    expect(
      client.media.url("/media/abc-123", {
        width: 1200,
        height: 630,
        fit: "cover",
        format: "auto",
        quality: 85,
      }),
    ).toBe("https://api.example.com/media/abc-123?w=1200&h=630&fit=cover&f=auto&q=85");
  });
});
