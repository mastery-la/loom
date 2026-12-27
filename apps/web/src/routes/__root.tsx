import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";
import { ArrowUpRightIcon } from "lucide-react";
import { getLoomClient, getStudioUrl } from "../lib/loom.ts";
import appCss from "../styles/app.css?url";

export const Route = createRootRoute({
  loader: async () => {
    const loom = getLoomClient();
    try {
      const [settings, nav] = await Promise.all([
        loom.global("site-settings").get(),
        loom.global("navigation").get(),
      ]);
      return { settings: settings?.data ?? null, nav: nav?.data ?? null };
    } catch {
      return { settings: null, nav: null };
    }
  },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Loom Editorial — Powered by Loom CMS" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
      },
    ],
  }),
  component: WebRootLayout,
});

function WebRootLayout() {
  const { settings, nav } = Route.useLoaderData();
  const siteName = settings?.siteName || "Loom Editorial";
  const footerNote =
    settings?.footerNote || "Woven with Loom CMS on Cloudflare Workers, D1, R2 & Images.";
  const announcement = nav?.announcementText;

  const headerLinks =
    (nav?.links as { header?: Array<{ label: string; href: string }> } | undefined)?.header ?? [
      { label: "Home", href: "/" },
      { label: "Journal", href: "/journal" },
      { label: "About", href: "/about" },
    ];

  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="flex min-h-screen flex-col">
        {announcement ? (
          <div className="bg-indigo-600 px-4 py-2 text-center text-xs font-medium text-white">
            {announcement}
          </div>
        ) : null}

        <header className="sticky top-0 z-20 border-b border-linen-200 bg-linen-50/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
            <Link to="/" className="font-serif text-xl font-semibold tracking-tight text-ink-950">
              {siteName}
            </Link>

            <nav className="flex items-center gap-6" aria-label="Primary navigation">
              {headerLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="text-sm font-medium text-ink-700 transition-colors hover:text-indigo-600"
                >
                  {link.label}
                </a>
              ))}
              <a
                href={getStudioUrl()}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-linen-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-ink-900 transition-colors hover:border-indigo-600 hover:text-indigo-600"
              >
                Open Studio
                <ArrowUpRightIcon className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </nav>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
          <Outlet />
        </main>

        <footer className="border-t border-linen-200 bg-linen-100/70">
          <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-6 py-8 text-xs text-ink-500 sm:flex-row">
            <p>{footerNote}</p>
            <p className="font-mono text-[11px]">apps/web · TanStack Start + @loom/client</p>
          </div>
        </footer>

        <Scripts />
      </body>
    </html>
  );
}
