import { listCollectionDefinitions, listGlobalDefinitions } from "@loom/schema";
import { Button, CommandPalette, LoomWordmark, cn } from "@loom/ui";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  ArrowUpRightIcon,
  BookOpenIcon,
  CompassIcon,
  FileTextIcon,
  ImageIcon,
  KeyRoundIcon,
  LayoutGridIcon,
  LogOutIcon,
  MenuIcon,
  PlusIcon,
  SlidersHorizontalIcon,
  UsersIcon,
  XIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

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
    "flex items-center gap-2.5 rounded-[9px] px-2.5 py-1.5 text-[13.5px] font-medium tracking-[-0.01em]",
    "transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.985] motion-reduce:active:scale-100",
    "focus-visible:outline-accent focus-visible:outline-2 focus-visible:outline-offset-2",
    active
      ? "bg-accent/[0.11] text-accent"
      : "text-label-primary/80 hover:text-label-primary hover:bg-black/[0.045]",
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

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const commandGroups = useMemo<Array<CommandPaletteGroup>>(
    () => [
      {
        label: "Create",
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
        label: "Go To",
        actions: [
          {
            id: "nav:overview",
            label: "Overview",
            hint: "/",
            icon: <LayoutGridIcon className="h-4 w-4" aria-hidden="true" />,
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
            label: "Media",
            hint: "R2 + Images",
            icon: <ImageIcon className="h-4 w-4" aria-hidden="true" />,
            onSelect: () => {
              void navigate({ to: "/media" });
            },
          },
          {
            id: "nav:api-keys",
            label: "API Keys",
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
      <div className="space-y-4 overflow-y-auto overscroll-contain pr-0.5">
        <div className="flex items-center justify-between px-1 pt-0.5">
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="focus-visible:outline-accent rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <LoomWordmark />
          </Link>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="text-label-secondary focus-visible:outline-accent cursor-pointer rounded-lg p-1.5 transition-colors hover:bg-black/[0.05] focus-visible:outline-2 focus-visible:outline-offset-2 lg:hidden"
          >
            <XIcon className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Spotlight ⌘K */}
        <CommandPalette groups={commandGroups} />

        <nav className="space-y-5 pt-1" aria-label="Studio navigation">
          <div className="space-y-0.5">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass(pathname === "/")}
            >
              <LayoutGridIcon className="h-4 w-4" aria-hidden="true" />
              <span>Overview</span>
            </Link>
          </div>

          <div className="space-y-0.5">
            <p className="text-label-tertiary px-2.5 pb-1 text-[11px] font-medium">Collections</p>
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

          <div className="space-y-0.5">
            <p className="text-label-tertiary px-2.5 pb-1 text-[11px] font-medium">Globals</p>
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

          <div className="space-y-0.5">
            <p className="text-label-tertiary px-2.5 pb-1 text-[11px] font-medium">Library</p>
            <Link
              to="/media"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass(pathname === "/media")}
            >
              <ImageIcon className="h-4 w-4" aria-hidden="true" />
              <span>Media</span>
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

      <div className="space-y-2 border-t border-black/[0.06] pt-3">
        {getWebUrl() ? (
          <a
            href={getWebUrl() ?? undefined}
            target="_blank"
            rel="noreferrer"
            className="text-label-secondary hover:text-label-primary focus-visible:outline-accent flex items-center justify-between rounded-[9px] px-2.5 py-1.5 text-xs font-medium transition-[background-color,color] duration-150 hover:bg-black/[0.04] focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <span>Open Website</span>
            <ArrowUpRightIcon className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
          </a>
        ) : null}

        <div className="flex items-center justify-between gap-2 rounded-xl bg-black/[0.04] px-2.5 py-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="text-label-primary flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.08)]">
              {initialsFor(user.name)}
            </div>
            <div className="min-w-0">
              <p className="text-label-primary truncate text-xs font-medium">{user.name}</p>
              <p className="text-label-secondary truncate text-[11px]">{user.email}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            aria-label="Sign out"
            onClick={() => onSignOut()}
            className="h-7 w-7 shrink-0 p-0"
          >
            <LogOutIcon className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="bg-canvas flex min-h-screen">
      <a
        href="#main-content"
        className="bg-accent sr-only fixed top-3 left-3 z-90 rounded-lg px-3 py-1.5 text-xs font-medium text-white shadow-md focus:not-sr-only focus:outline-2 focus:outline-offset-2 focus:outline-white"
      >
        Skip to content
      </a>

      {/* Desktop Frosted Sidebar */}
      <aside className="loom-glass-sidebar sticky top-0 hidden h-screen w-60 shrink-0 p-3.5 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Studio navigation"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-black/25 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="loom-glass-sidebar relative z-10 h-full w-68 overscroll-contain p-4 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="loom-glass-bar sticky top-0 z-20 flex h-13 items-center justify-between px-4 lg:hidden">
          <button
            type="button"
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
            className="text-label-primary focus-visible:outline-accent cursor-pointer rounded-lg p-2 transition-colors hover:bg-black/[0.05] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96] motion-reduce:active:scale-100"
          >
            <MenuIcon className="h-5 w-5" aria-hidden="true" />
          </button>
          <LoomWordmark />
          <div className="w-9" />
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-5xl flex-1 px-5 py-8 outline-none sm:px-9"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
