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

function getUpstreamApiUrl(): string {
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

  const upstreamBase = getUpstreamApiUrl();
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
  const upstreamResponse = await fetch(targetUrl.toString(), {
    method: request.method,
    headers,
    body: hasBody ? request.body : undefined,
    redirect: "manual",
  });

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
