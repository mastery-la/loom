import { listCollectionDefinitions, listGlobalDefinitions } from "@loom/schema";
import { Button, CommandPalette, LoomWordmark, cn } from "@loom/ui";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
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
  PlusIcon,
  SlidersHorizontalIcon,
  UsersIcon,
  XIcon,
} from "lucide-react";
import { useMemo, useState } from "react";

import { getWebUrl } from "../lib/env.ts";

import type { StudioUser } from "./auth-gate.tsx";
import type { CommandPaletteGroup } from "@loom/ui";
import type { ReactNode } from "react";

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

function navLinkClass(active: boolean): string {
  return cn(
    "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-all",
    active
      ? "bg-indigo-600 text-white shadow-[0_2px_8px_-2px_rgba(43,71,120,0.45)]"
      : "text-ink-700 hover:bg-linen-200/75 hover:text-ink-950",
  );
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function StudioShell({
  user,
  onSignOut,
  children,
}: {
  readonly user: StudioUser;
  readonly onSignOut: () => Promise<void>;
  readonly children: ReactNode;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const collections = listCollectionDefinitions();
  const globals = listGlobalDefinitions();

  const commandGroups = useMemo<Array<CommandPaletteGroup>>(
    () => [
      {
        label: "Create New",
        actions: collections.map((col) => ({
          id: `new:${col.slug}`,
          label: `New ${col.singularLabel}`,
          hint: col.label,
          icon: <PlusIcon className="h-4 w-4" aria-hidden="true" />,
          onSelect: () => {
            void navigate({
              to: "/collections/$collection/new",
              params: { collection: col.slug },
            });
          },
        })),
      },
      {
        label: "Navigate",
        actions: [
          {
            id: "nav:overview",
            label: "Editorial Overview",
            hint: "/",
            icon: <LayoutDashboardIcon className="h-4 w-4" aria-hidden="true" />,
            onSelect: () => {
              void navigate({ to: "/" });
            },
          },
          ...collections.map((col) => ({
            id: `col:${col.slug}`,
            label: col.label,
            hint: `/${col.slug}`,
            icon: iconFor(col.icon),
            onSelect: () => {
              void navigate({
                to: "/collections/$collection",
                params: { collection: col.slug },
              });
            },
          })),
          ...globals.map((glob) => ({
            id: `glob:${glob.slug}`,
            label: glob.label,
            hint: "global",
            icon: iconFor(glob.icon),
            onSelect: () => {
              void navigate({
                to: "/globals/$slug",
                params: { slug: glob.slug },
              });
            },
          })),
          {
            id: "nav:media",
            label: "Media Library",
            hint: "R2 + Images",
            icon: <ImageIcon className="h-4 w-4" aria-hidden="true" />,
            onSelect: () => {
              void navigate({ to: "/media" });
            },
          },
          {
            id: "nav:api-keys",
            label: "Delivery API Keys",
            hint: "tokens",
            icon: <KeyRoundIcon className="h-4 w-4" aria-hidden="true" />,
            onSelect: () => {
              void navigate({ to: "/api-keys" });
            },
          },
        ],
      },
    ],
    [collections, globals, navigate],
  );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between gap-4">
      <div className="space-y-5 overflow-y-auto pr-0.5">
        <div className="flex items-center justify-between px-1.5 pt-1">
          <Link to="/" onClick={() => setMobileOpen(false)}>
            <LoomWordmark subtitle="Studio" />
          </Link>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="text-ink-500 hover:bg-linen-200 cursor-pointer rounded-lg p-1.5 lg:hidden"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        {/* ⌘K Command Palette */}
        <CommandPalette groups={commandGroups} />

        <nav className="space-y-5" aria-label="Studio navigation">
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
            <p className="text-ink-400 px-3 text-[11px] font-semibold tracking-wider uppercase">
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
            <p className="text-ink-400 px-3 text-[11px] font-semibold tracking-wider uppercase">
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
            <p className="text-ink-400 px-3 text-[11px] font-semibold tracking-wider uppercase">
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

      <div className="border-linen-200 space-y-2.5 border-t pt-4">
        <a
          href={getWebUrl()}
          target="_blank"
          rel="noreferrer"
          className="border-linen-200 text-ink-700 hover:border-linen-300 hover:text-ink-950 flex items-center justify-between rounded-xl border bg-white px-3 py-2 text-xs font-medium shadow-2xs transition-colors"
        >
          <span>View Public Website</span>
          <ExternalLinkIcon className="text-ink-400 h-3.5 w-3.5" aria-hidden="true" />
        </a>

        <div className="bg-linen-200/65 flex items-center justify-between gap-2 rounded-xl px-2.5 py-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-xs font-semibold text-indigo-700">
              {initialsFor(user.name)}
            </div>
            <div className="min-w-0">
              <p className="text-ink-900 truncate text-xs font-semibold">{user.name}</p>
              <p className="text-ink-500 truncate text-[11px]">{user.email}</p>
            </div>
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
    <div className="bg-linen-100 flex min-h-screen">
      {/* Desktop Sidebar */}
      <aside className="border-linen-200 bg-linen-50/95 sticky top-0 hidden h-screen w-68 shrink-0 border-r p-4 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="bg-ink-950/35 fixed inset-0 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="border-linen-200 bg-linen-50 relative z-10 h-full w-72 border-r p-4 shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-linen-200 bg-linen-50/90 sticky top-0 z-20 flex h-14 items-center justify-between border-b px-4 backdrop-blur-md lg:hidden">
          <button
            type="button"
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
            className="text-ink-700 hover:bg-linen-200 cursor-pointer rounded-lg p-2"
          >
            <MenuIcon className="h-5 w-5" />
          </button>
          <LoomWordmark />
          <div className="w-9" />
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
