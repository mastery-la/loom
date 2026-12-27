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
  ArrowRightIcon,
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

function getEditorialGreeting(): string {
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
        eyebrow={getEditorialGreeting()}
        title="Editorial Overview"
        description="Weave collections, site globals, R2 media assets, and typed delivery keys from one calm studio."
        actions={
          <>
            <Link to="/media">
              <Button variant="secondary">
                <ImageIcon className="h-4 w-4" aria-hidden="true" />
                Media Library
              </Button>
            </Link>
            <Link to="/collections/$collection/new" params={{ collection: "posts" }}>
              <Button variant="solid">
                <PlusIcon className="h-4 w-4" aria-hidden="true" />
                New Post
              </Button>
            </Link>
          </>
        }
      />

      {error ? (
        <Card className="border-terracotta-600/25 bg-terracotta-100/60 text-terracotta-600 p-5 text-sm">
          {error}
        </Card>
      ) : null}

      {/* Metric Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          {
            label: "Published",
            value: stats?.publishedEntries ?? 0,
            hint: "Live on Delivery API",
            icon: <FileTextIcon className="text-sage-700 h-4 w-4" aria-hidden="true" />,
            iconBg: "bg-sage-100",
          },
          {
            label: "Drafts",
            value: stats?.draftEntries ?? 0,
            hint: "Work in progress",
            icon: <LayersIcon className="text-ochre-700 h-4 w-4" aria-hidden="true" />,
            iconBg: "bg-ochre-100",
          },
          {
            label: "Media Assets",
            value: stats?.mediaCount ?? 0,
            hint: "R2 + Cloudflare Images",
            icon: <ImageIcon className="h-4 w-4 text-indigo-700" aria-hidden="true" />,
            iconBg: "bg-indigo-100",
          },
          {
            label: "API Keys",
            value: stats?.apiKeyCount ?? 0,
            hint: "Preview & delivery",
            icon: <KeyRoundIcon className="h-4 w-4 text-indigo-700" aria-hidden="true" />,
            iconBg: "bg-indigo-100",
          },
        ].map((metric) => (
          <Card key={metric.label} className="hover:border-linen-300 p-5 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-ink-500 text-xs font-semibold tracking-wide uppercase">
                {metric.label}
              </span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-xl ${metric.iconBg}`}
              >
                {metric.icon}
              </span>
            </div>
            <div className="mt-3">
              {loading ? (
                <Skeleton className="h-9 w-14" />
              ) : (
                <p className="text-ink-950 font-serif text-3xl font-semibold">{metric.value}</p>
              )}
            </div>
            <p className="text-ink-500 mt-1 text-xs">{metric.hint}</p>
          </Card>
        ))}
      </div>

      {/* Collections Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-ink-950 font-serif text-xl font-semibold">Collections</h2>
          {stats && stats.totalEntries === 0 ? (
            <Button size="sm" variant="secondary" onClick={handleSeed}>
              <SparklesIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Load Starter Content
            </Button>
          ) : null}
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {loading
            ? [0, 1, 2].map((idx) => (
                <Card key={idx} className="space-y-4 p-5">
                  <Skeleton className="h-6 w-28" />
                  <Skeleton className="h-2 w-full rounded-full" />
                  <Skeleton className="h-4 w-24" />
                </Card>
              ))
            : (stats?.collections ?? []).map((col) => {
                const publishedRatio =
                  col.total > 0 ? Math.round((col.published / col.total) * 100) : 0;
                return (
                  <Card
                    key={col.slug}
                    className="hover:border-linen-300 flex flex-col justify-between p-5 transition-all hover:shadow-xs"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Link
                          to="/collections/$collection"
                          params={{ collection: col.slug }}
                          className="text-ink-950 font-serif text-lg font-semibold hover:text-indigo-600"
                        >
                          {col.label}
                        </Link>
                        <Badge tone="indigo">{col.total} entries</Badge>
                      </div>

                      <div className="space-y-1.5">
                        <div className="bg-linen-200 h-1.5 w-full overflow-hidden rounded-full">
                          <div
                            className="bg-sage-600 h-full rounded-full transition-all duration-500"
                            style={{ width: `${publishedRatio}%` }}
                          />
                        </div>
                        <div className="text-ink-500 flex items-center justify-between text-xs">
                          <span>{col.published} published</span>
                          <span>{col.drafts} drafts</span>
                        </div>
                      </div>
                    </div>

                    <div className="border-linen-200 mt-5 flex items-center justify-between border-t pt-3.5">
                      <Link
                        to="/collections/$collection"
                        params={{ collection: col.slug }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                      >
                        Browse
                        <ArrowRightIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      <Link
                        to="/collections/$collection/new"
                        params={{ collection: col.slug }}
                        className="text-ink-600 hover:text-ink-950 inline-flex items-center gap-1 text-xs font-medium"
                      >
                        <PlusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        Create
                      </Link>
                    </div>
                  </Card>
                );
              })}
        </div>
      </section>

      {/* Recent Activity */}
      <section className="space-y-3">
        <h2 className="text-ink-950 font-serif text-xl font-semibold">Recently Edited</h2>
        <Card className="overflow-hidden">
          {loading ? (
            <ListRowSkeleton rows={4} />
          ) : !stats || stats.recentEntries.length === 0 ? (
            <div className="text-ink-500 p-8 text-center text-sm">
              No entries yet. Create your first entry from any collection above.
            </div>
          ) : (
            <div className="divide-linen-200 divide-y">
              {stats.recentEntries.map((entry) => (
                <Link
                  key={entry.id}
                  to="/entries/$entryId"
                  params={{ entryId: entry.id }}
                  className="group hover:bg-linen-50 flex items-center justify-between gap-4 px-5 py-3.5 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-ink-950 truncate text-sm font-medium group-hover:text-indigo-700">
                      {entry.title}
                    </p>
                    <p className="text-ink-500 mt-0.5 flex items-center gap-2 text-xs">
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
                      className="text-ink-400 h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600"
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
