import { LoomToaster } from "@loom/ui";
import { HeadContent, Outlet, Scripts, createRootRoute } from "@tanstack/react-router";

import { AuthGate } from "../components/auth-gate.tsx";
import { StudioShell } from "../components/studio-shell.tsx";
import appCss from "../styles/app.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#f5f5f7" },
      { title: "Loom Studio" },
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
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap",
      },
    ],
  }),
  component: RootDocument,
});

function RootDocument() {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <AuthGate>
          {(user, signOut) => (
            <StudioShell user={user} onSignOut={signOut}>
              <Outlet />
            </StudioShell>
          )}
        </AuthGate>
        <LoomToaster />
        <Scripts />
      </body>
    </html>
  );
}
