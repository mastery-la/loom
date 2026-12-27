import { loomConfig, type CollectionDefinition, type GlobalDefinition } from "@loom/schema";
import { Button, LoomWordmark, cn } from "@loom/ui";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  BookOpenIcon,
  CompassIcon,
  ExternalLinkIcon,
  FileTextIcon,
  ImageIcon,
  KeyRoundIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  MenuIcon,
  SlidersHorizontalIcon,
  UsersIcon,
  XIcon,
} from "lucide-react";
import * as React from "react";
import { getWebUrl } from "../lib/env.ts";
import type { StudioUser } from "./auth-gate.tsx";

function iconFor(name?: string) {
  switch (name) {
    case "file-text":
      return <FileTextIcon className="h-4 w-4" aria-hidden="true" />;
    case "book-open":
      return <BookOpenIcon className="h-4 w-4" aria-hidden="true" />;
    case "users":
      return <UsersIcon className="h-4 w-4" aria-hidden="true" />;
    case "sliders":
      return <SlidersHorizontalIcon className="h-4 w-4" aria-hidden="true" />;
    case "compass":
      return <CompassIcon className="h-4 w-4" aria-hidden="true" />;
    default:
      return <FileTextIcon className="h-4 w-4" aria-hidden="true" />;
  }
}

export function StudioShell({
  user,
  onSignOut,
  children,
}: {
  readonly user: StudioUser;
  readonly onSignOut: () => Promise<void>;
  readonly children: React.ReactNode;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const collections = Object.values(loomConfig.collections) as unknown as CollectionDefinition[];
  const globals = Object.values(loomConfig.globals) as unknown as GlobalDefinition[];

  const navLinkClass = (active: boolean) =>
    cn(
      "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
      active
        ? "bg-indigo-600 text-white shadow-2xs"
        : "text-ink-700 hover:bg-linen-200/70 hover:text-ink-950",
    );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2 pt-1">
          <Link to="/" onClick={() => setMobileOpen(false)}>
            <LoomWordmark subtitle="Studio" />
          </Link>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-ink-500 hover:bg-linen-200 lg:hidden cursor-pointer"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        <nav className="space-y-6" aria-label="Studio navigation">
          <div className="space-y-1">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass(pathname === "/")}
            >
              <LayoutDashboardIcon className="h-4 w-4" aria-hidden="true" />
              <span>Overview</span>
            </Link>
          </div>

          <div className="space-y-1">
            <p className="px-3 text-[11px] font-semibold tracking-wider text-ink-400 uppercase">
              Collections
            </p>
            {collections.map((col) => {
              const active = pathname.startsWith(`/collections/${col.slug}`);
              return (
                <Link
                  key={col.slug}
                  to="/collections/$collection"
                  params={{ collection: col.slug }}
                  onClick={() => setMobileOpen(false)}
                  className={navLinkClass(active)}
                >
                  {iconFor(col.icon)}
                  <span>{col.label}</span>
                </Link>
              );
            })}
          </div>

          <div className="space-y-1">
            <p className="px-3 text-[11px] font-semibold tracking-wider text-ink-400 uppercase">
              Site Globals
            </p>
            {globals.map((glob) => {
              const active = pathname === `/globals/${glob.slug}`;
              return (
                <Link
                  key={glob.slug}
                  to="/globals/$slug"
                  params={{ slug: glob.slug }}
                  onClick={() => setMobileOpen(false)}
                  className={navLinkClass(active)}
                >
                  {iconFor(glob.icon)}
                  <span>{glob.label}</span>
                </Link>
              );
            })}
          </div>

          <div className="space-y-1">
            <p className="px-3 text-[11px] font-semibold tracking-wider text-ink-400 uppercase">
              Assets & Delivery
            </p>
            <Link
              to="/media"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass(pathname === "/media")}
            >
              <ImageIcon className="h-4 w-4" aria-hidden="true" />
              <span>Media Library</span>
            </Link>
            <Link
              to="/api-keys"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass(pathname === "/api-keys")}
            >
              <KeyRoundIcon className="h-4 w-4" aria-hidden="true" />
              <span>API Keys</span>
            </Link>
          </div>
        </nav>
      </div>

      <div className="space-y-3 border-t border-linen-200 pt-4">
        <a
          href={getWebUrl()}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between rounded-xl border border-linen-200 bg-white px-3 py-2 text-xs font-medium text-ink-700 transition-colors hover:border-linen-300 hover:text-ink-950"
        >
          <span>View Public Website</span>
          <ExternalLinkIcon className="h-3.5 w-3.5 text-ink-400" aria-hidden="true" />
        </a>

        <div className="flex items-center justify-between gap-2 rounded-xl bg-linen-200/60 px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-ink-900">{user.name}</p>
            <p className="truncate text-[11px] text-ink-500">{user.email}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            aria-label="Sign out"
            onClick={() => onSignOut()}
            className="h-8 w-8 shrink-0 p-0"
          >
            <LogOutIcon className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-linen-100">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-68 shrink-0 border-r border-linen-200 bg-linen-50/90 p-4 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink-950/35 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 border-r border-linen-200 bg-linen-50 p-4 shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-linen-200 bg-linen-50/90 px-4 backdrop-blur-md lg:hidden">
          <button
            type="button"
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-ink-700 hover:bg-linen-200 cursor-pointer"
          >
            <MenuIcon className="h-5 w-5" />
          </button>
          <LoomWordmark />
          <div className="w-9" />
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
