import { HeadContent, Link, Outlet, Scripts, createRootRoute } from "@tanstack/react-router";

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
      { charSet: "utf8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Loom" },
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
        href: "https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&display=swap",
      },
    ],
  }),
  component: WebRootLayout,
});

function WebRootLayout() {
  const { settings, nav } = Route.useLoaderData();
  const siteName = settings?.siteName || "Loom";
  const footerNote = settings?.footerNote || "Published with Loom.";
  const announcement = nav?.announcementText?.trim() || "";

  const headerLinks = (
    nav?.links as { header?: Array<{ label: string; href: string }> } | undefined
  )?.header ?? [
    { label: "Home", href: "/" },
    { label: "Journal", href: "/journal" },
    { label: "About", href: "/about" },
  ];

  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="bg-paper text-ink-900 flex min-h-screen flex-col">
        {announcement ? (
          <div className="border-rule text-ink-600 border-b px-6 py-2 text-center text-xs">
            {announcement}
          </div>
        ) : null}

        <header className="mx-auto w-full max-w-[680px] px-6 pt-12 sm:pt-16">
          <div className="pb-5 text-center">
            <Link
              to="/"
              className="text-ink-900 font-serif text-[2rem] leading-none font-normal tracking-[-0.025em] sm:text-[2.4rem]"
            >
              {siteName}
            </Link>
          </div>

          <div className="border-ink-900 border-t pt-0.5">
            <nav
              aria-label="Primary navigation"
              className="border-rule flex items-center justify-between gap-4 border-t border-b py-3"
            >
              <div className="flex flex-wrap items-center gap-6">
                {headerLinks.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    className="text-ink-600 hover:text-ink-900 text-[11px] font-medium tracking-[0.12em] uppercase transition-colors"
                  >
                    {link.label}
                  </a>
                ))}
              </div>
              <a
                href={getStudioUrl()}
                target="_blank"
                rel="noreferrer"
                className="text-ink-500 hover:text-ink-900 text-[11px] font-medium tracking-[0.12em] uppercase transition-colors"
              >
                Studio ↗
              </a>
            </nav>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[680px] flex-1 px-6 py-12 sm:py-16">
          <Outlet />
        </main>

        <footer className="mx-auto w-full max-w-[680px] px-6 pb-14">
          <div className="border-rule text-ink-500 flex flex-col items-start justify-between gap-2 border-t pt-6 text-xs sm:flex-row sm:items-center">
            <p>{footerNote}</p>
            <a
              href={getStudioUrl()}
              target="_blank"
              rel="noreferrer"
              className="hover:text-ink-900 transition-colors"
            >
              Loom Studio
            </a>
          </div>
        </footer>

        <Scripts />
      </body>
    </html>
  );
}
