import { createFileRoute } from "@tanstack/react-router";

const FORWARDED_REQUEST_HEADERS = [
  "accept",
  "accept-language",
  "authorization",
  "content-type",
  "cookie",
  "if-none-match",
  "if-modified-since",
  "range",
  "user-agent",
  "x-requested-with",
];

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

interface CloudflareRuntimeBindings {
  readonly apiBinding: ServiceFetcher | null;
  readonly apiUrl: string | null;
}

async function readCloudflareBindings(): Promise<CloudflareRuntimeBindings> {
  try {
    const mod: unknown = await import("cloudflare:workers");
    if (typeof mod === "object" && mod !== null && "env" in mod) {
      const workerEnv: unknown = mod.env;
      if (typeof workerEnv === "object" && workerEnv !== null) {
        const apiBinding =
          "API" in workerEnv && isServiceFetcher(workerEnv.API) ? workerEnv.API : null;
        const apiUrl =
          "LOOM_API_URL" in workerEnv &&
          typeof workerEnv.LOOM_API_URL === "string" &&
          workerEnv.LOOM_API_URL.trim() !== ""
            ? workerEnv.LOOM_API_URL.trim().replace(/\/+$/, "")
            : null;
        return { apiBinding, apiUrl };
      }
    }
  } catch {
    // Non-Cloudflare runtime fallback
  }
  return { apiBinding: null, apiUrl: null };
}

function getFallbackUpstreamApiUrl(): string {
  const fromEnv =
    (typeof process !== "undefined" ? process.env?.LOOM_API_URL : undefined) ||
    import.meta.env.VITE_LOOM_API_URL;
  return (fromEnv && fromEnv.trim() !== "" ? fromEnv : "http://localhost:8787").replace(/\/+$/, "");
}

async function proxyToLoomApi(request: Request): Promise<Response> {
  const incomingUrl = new URL(request.url);
  const incomingOrigin = request.headers.get("origin");

  // Reject cross-origin state-changing requests to the Studio proxy (CSRF protection)
  if (
    incomingOrigin &&
    request.method !== "GET" &&
    request.method !== "HEAD" &&
    request.method !== "OPTIONS" &&
    incomingOrigin !== incomingUrl.origin
  ) {
    return Response.json({ error: "Cross-origin request rejected." }, { status: 403 });
  }

  const { apiBinding, apiUrl } = await readCloudflareBindings();
  const upstreamBase = apiUrl ?? getFallbackUpstreamApiUrl();
  const targetUrl = new URL(`${incomingUrl.pathname}${incomingUrl.search}`, upstreamBase);

  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value !== null) {
      headers.set(name, value);
    }
  }
  headers.set("origin", targetUrl.origin);
  headers.set("x-forwarded-host", incomingUrl.host);
  headers.set("x-forwarded-proto", incomingUrl.protocol.replace(":", ""));

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const upstreamRequest = new Request(targetUrl.toString(), {
    method: request.method,
    headers,
    body: hasBody ? request.body : undefined,
    redirect: "manual",
  });

  // Use Cloudflare Service Binding when available (avoids Error 1042 on *.workers.dev)
  const upstreamResponse = apiBinding
    ? await apiBinding.fetch(upstreamRequest)
    : await fetch(upstreamRequest);

  const responseHeaders = new Headers(upstreamResponse.headers);
  responseHeaders.delete("content-encoding");
  responseHeaders.delete("content-length");

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  });
}

export const Route = createFileRoute("/api/$")({
  server: {
    handlers: {
      GET: ({ request }) => proxyToLoomApi(request),
      POST: ({ request }) => proxyToLoomApi(request),
      PUT: ({ request }) => proxyToLoomApi(request),
      PATCH: ({ request }) => proxyToLoomApi(request),
      DELETE: ({ request }) => proxyToLoomApi(request),
      HEAD: ({ request }) => proxyToLoomApi(request),
      OPTIONS: ({ request }) => proxyToLoomApi(request),
    },
  },
});
