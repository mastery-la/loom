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
  head: ({ loaderData }) => ({
    meta: [
      { charSet: "utf8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#ffffff" },
      { title: loaderData?.settings?.siteName || "Loom" },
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
  const studioUrl = getStudioUrl();

  const headerLinks = (
    nav?.links as { header?: Array<{ label: string; href: string }> } | undefined
  )?.header ?? [
    { label: "Home", href: "/" },
    { label: "Journal", href: "/journal" },
    { label: "About", href: "/about" },
  ];

  const navLinkClass =
    "text-ink-600 hover:text-ink-900 focus-visible:outline-ink-900 text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4";

  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="bg-paper text-ink-900 flex min-h-screen flex-col">
        <a
          href="#main-content"
          className="bg-ink-900 text-paper sr-only fixed top-3 left-3 z-50 px-3 py-1.5 text-xs focus:not-sr-only focus:outline-2 focus:outline-offset-2 focus:outline-black"
        >
          Skip to content
        </a>

        {announcement ? (
          <div className="border-rule text-ink-600 border-b px-6 py-2 text-center text-xs">
            {announcement}
          </div>
        ) : null}

        <header className="mx-auto w-full max-w-[680px] px-6 pt-12 sm:pt-16">
          <div className="pb-5 text-center">
            <Link
              to="/"
              className="text-ink-900 focus-visible:outline-ink-900 font-serif text-[2rem] leading-none font-normal tracking-[-0.025em] focus-visible:outline-2 focus-visible:outline-offset-4 sm:text-[2.4rem]"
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
                {headerLinks.map((link) =>
                  link.href.startsWith("/") ? (
                    <Link key={link.href} to={link.href} className={navLinkClass}>
                      {link.label}
                    </Link>
                  ) : (
                    <a key={link.href} href={link.href} className={navLinkClass}>
                      {link.label}
                    </a>
                  ),
                )}
              </div>
              {studioUrl ? (
                <a
                  href={studioUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-ink-500 hover:text-ink-900 focus-visible:outline-ink-900 text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  Studio ↗
                </a>
              ) : null}
            </nav>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[680px] flex-1 px-6 py-12 outline-none sm:py-16"
        >
          <Outlet />
        </main>

        <footer className="mx-auto w-full max-w-[680px] px-6 pb-14">
          <div className="border-rule text-ink-500 flex flex-col items-start justify-between gap-2 border-t pt-6 text-xs sm:flex-row sm:items-center">
            <p>{footerNote}</p>
            {studioUrl ? (
              <a
                href={studioUrl}
                target="_blank"
                rel="noreferrer"
                className="hover:text-ink-900 focus-visible:outline-ink-900 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                Loom Studio
              </a>
            ) : null}
          </div>
        </footer>

        <Scripts />
      </body>
    </html>
  );
}
