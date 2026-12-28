import {
  Badge,
  Button,
  Card,
  ListRowSkeleton,
  PageHeader,
  Skeleton,
  StatusBadge,
  loomToast,
} from "@loom/ui";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ChevronRightIcon,
  FileTextIcon,
  ImageIcon,
  KeyRoundIcon,
  LayersIcon,
  PlusIcon,
  SparklesIcon,
} from "lucide-react";
import { useEffect, useState } from "react";

import { studioApi } from "../lib/api.ts";

import type { StudioStats } from "../lib/api.ts";

export const Route = createFileRoute("/")({
  component: OverviewPage,
});

function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) {
    return "Good morning";
  }
  if (hour < 18) {
    return "Good afternoon";
  }
  return "Good evening";
}

function OverviewPage() {
  const [stats, setStats] = useState<StudioStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await studioApi.getStats();
        if (!cancelled) {
          setStats(res.stats);
          setError(null);
        }
      } catch (error_) {
        if (!cancelled) {
          setError(error_ instanceof Error ? error_.message : "Could not load workspace stats.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const handleSeed = async () => {
    try {
      const res = await studioApi.seedStarter();
      loomToast(res.seeded ? "Starter content loaded" : "Workspace already has content");
      setReloadTick((n) => n + 1);
    } catch (error_) {
      loomToast("Could not seed starter content", {
        description: error_ instanceof Error ? error_.message : "Unexpected error",
      });
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={getGreeting()}
        title="Overview"
        description="Manage collections, site globals, media assets, and delivery API keys."
        actions={
          <>
            <Link to="/media">
              <Button variant="secondary">
                <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Media
              </Button>
            </Link>
            <Link to="/collections/$collection/new" params={{ collection: "posts" }}>
              <Button variant="solid">
                <PlusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                New Post
              </Button>
            </Link>
          </>
        }
      />

      {error ? (
        <Card className="bg-system-red-soft text-system-red border-transparent p-4 text-[13px]">
          {error}
        </Card>
      ) : null}

      {/* Metric Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {[
          {
            label: "Published",
            value: stats?.publishedEntries ?? 0,
            hint: "Live on Delivery API",
            icon: <FileTextIcon className="text-system-green h-4 w-4" aria-hidden="true" />,
            iconBg: "bg-system-green-soft",
          },
          {
            label: "Drafts",
            value: stats?.draftEntries ?? 0,
            hint: "In progress",
            icon: <LayersIcon className="text-system-amber h-4 w-4" aria-hidden="true" />,
            iconBg: "bg-system-amber-soft",
          },
          {
            label: "Media",
            value: stats?.mediaCount ?? 0,
            hint: "R2 + Cloudflare Images",
            icon: <ImageIcon className="text-accent h-4 w-4" aria-hidden="true" />,
            iconBg: "bg-accent-soft",
          },
          {
            label: "API Keys",
            value: stats?.apiKeyCount ?? 0,
            hint: "Preview & delivery",
            icon: <KeyRoundIcon className="text-label-secondary h-4 w-4" aria-hidden="true" />,
            iconBg: "bg-fill-subtle",
          },
        ].map((metric) => (
          <Card key={metric.label} className="p-4.5">
            <div className="flex items-center justify-between">
              <span className="text-label-secondary text-xs font-medium">{metric.label}</span>
              <span
                className={`flex h-7.5 w-7.5 items-center justify-center rounded-lg ${metric.iconBg}`}
              >
                {metric.icon}
              </span>
            </div>
            <div className="mt-3">
              {loading ? (
                <Skeleton className="h-8 w-12" />
              ) : (
                <p className="text-label-primary text-[28px] leading-none font-semibold tracking-[-0.03em] tabular-nums">
                  {metric.value}
                </p>
              )}
            </div>
            <p className="text-label-tertiary mt-1.5 text-[11px]">{metric.hint}</p>
          </Card>
        ))}
      </div>

      {/* Collections Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-label-primary text-[17px] font-semibold tracking-[-0.02em]">
            Collections
          </h2>
          {stats && stats.totalEntries === 0 ? (
            <Button size="sm" variant="secondary" onClick={handleSeed}>
              <SparklesIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Load Starter Content
            </Button>
          ) : null}
        </div>
        <div className="grid gap-3.5 md:grid-cols-3">
          {loading
            ? [0, 1, 2].map((idx) => (
                <Card key={idx} className="space-y-4 p-5">
                  <Skeleton className="h-5 w-28" />
                  <Skeleton className="h-1.5 w-full rounded-full" />
                  <Skeleton className="h-4 w-24" />
                </Card>
              ))
            : (stats?.collections ?? []).map((col) => {
                const publishedRatio =
                  col.total > 0 ? Math.round((col.published / col.total) * 100) : 0;
                return (
                  <Card
                    key={col.slug}
                    className="flex flex-col justify-between p-5 transition-colors hover:border-black/[0.12]"
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between">
                        <Link
                          to="/collections/$collection"
                          params={{ collection: col.slug }}
                          className="text-label-primary hover:text-accent text-[15px] font-semibold tracking-[-0.015em] transition-colors"
                        >
                          {col.label}
                        </Link>
                        <Badge tone="neutral">{col.total}</Badge>
                      </div>

                      <div className="space-y-1.5">
                        <div className="bg-fill-muted h-1.5 w-full overflow-hidden rounded-full">
                          <div
                            className="bg-system-green-dot h-full rounded-full transition-all duration-500"
                            style={{ width: `${publishedRatio}%` }}
                          />
                        </div>
                        <div className="text-label-secondary flex items-center justify-between text-xs tabular-nums">
                          <span>{col.published} published</span>
                          <span>{col.drafts} drafts</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-black/[0.06] pt-3">
                      <Link
                        to="/collections/$collection"
                        params={{ collection: col.slug }}
                        className="text-accent inline-flex items-center gap-0.5 text-xs font-medium hover:underline"
                      >
                        Browse
                        <ChevronRightIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      <Link
                        to="/collections/$collection/new"
                        params={{ collection: col.slug }}
                        className="text-label-secondary hover:text-label-primary inline-flex items-center gap-1 text-xs font-medium"
                      >
                        <PlusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        New
                      </Link>
                    </div>
                  </Card>
                );
              })}
        </div>
      </section>

      {/* Recent Activity */}
      <section className="space-y-3">
        <h2 className="text-label-primary text-[17px] font-semibold tracking-[-0.02em]">
          Recently Edited
        </h2>
        <Card className="overflow-hidden">
          {loading ? (
            <ListRowSkeleton rows={4} />
          ) : !stats || stats.recentEntries.length === 0 ? (
            <div className="text-label-secondary p-8 text-center text-[13px]">
              No entries yet. Create your first entry from any collection above.
            </div>
          ) : (
            <div className="divide-y divide-black/[0.06]">
              {stats.recentEntries.map((entry) => (
                <Link
                  key={entry.id}
                  to="/entries/$entryId"
                  params={{ entryId: entry.id }}
                  className="group flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-black/[0.02]"
                >
                  <div className="min-w-0">
                    <p className="text-label-primary truncate text-[14px] font-medium tracking-[-0.01em]">
                      {entry.title}
                    </p>
                    <p className="text-label-secondary mt-0.5 flex items-center gap-2 text-xs">
                      <span className="font-mono text-[11px]">
                        /{entry.collection}/{entry.slug}
                      </span>
                      <span>·</span>
                      <span>Updated {formatRelativeDate(entry.updatedAt)}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <StatusBadge status={entry.status} />
                    <ChevronRightIcon
                      className="text-label-tertiary group-hover:text-label-primary h-4 w-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </section>
    </div>
  );
}
