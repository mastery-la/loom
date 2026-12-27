import {
  Badge,
  Button,
  Card,
  PageHeader,
  StatusBadge,
  loomToast,
} from "@loom/ui";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowRightIcon,
  FileTextIcon,
  ImageIcon,
  KeyRoundIcon,
  LayersIcon,
  PlusIcon,
  SparklesIcon,
} from "lucide-react";
import * as React from "react";
import { studioApi, type StudioStats } from "../lib/api.ts";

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

function OverviewPage() {
  const [stats, setStats] = React.useState<StudioStats | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await studioApi.getStats();
      setStats(res.stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load workspace stats.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const handleSeed = async () => {
    try {
      const res = await studioApi.seedStarter();
      loomToast(res.seeded ? "Starter content loaded" : "Workspace already has content");
      await load();
    } catch (err) {
      loomToast("Could not seed starter content", {
        description: err instanceof Error ? err.message : "Unexpected error",
      });
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Workspace"
        title="Editorial Overview"
        description="Manage collections, global site settings, media assets in R2, and typed delivery keys from one calm studio."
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
        <Card className="border-terracotta-600/25 bg-terracotta-100/60 p-5 text-sm text-terracotta-600">
          {error}
        </Card>
      ) : null}

      {/* Metric Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-ink-500">
            <span className="text-xs font-semibold tracking-wide uppercase">Published</span>
            <FileTextIcon className="h-4 w-4 text-sage-600" aria-hidden="true" />
          </div>
          <p className="mt-3 font-serif text-3xl font-semibold text-ink-950">
            {loading ? "—" : (stats?.publishedEntries ?? 0)}
          </p>
          <p className="mt-1 text-xs text-ink-500">Live on Delivery API</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-ink-500">
            <span className="text-xs font-semibold tracking-wide uppercase">Drafts</span>
            <LayersIcon className="h-4 w-4 text-ochre-700" aria-hidden="true" />
          </div>
          <p className="mt-3 font-serif text-3xl font-semibold text-ink-950">
            {loading ? "—" : (stats?.draftEntries ?? 0)}
          </p>
          <p className="mt-1 text-xs text-ink-500">In progress</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-ink-500">
            <span className="text-xs font-semibold tracking-wide uppercase">Media Assets</span>
            <ImageIcon className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          </div>
          <p className="mt-3 font-serif text-3xl font-semibold text-ink-950">
            {loading ? "—" : (stats?.mediaCount ?? 0)}
          </p>
          <p className="mt-1 text-xs text-ink-500">R2 + Cloudflare Images</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-ink-500">
            <span className="text-xs font-semibold tracking-wide uppercase">API Keys</span>
            <KeyRoundIcon className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          </div>
          <p className="mt-3 font-serif text-3xl font-semibold text-ink-950">
            {loading ? "—" : (stats?.apiKeyCount ?? 0)}
          </p>
          <p className="mt-1 text-xs text-ink-500">Preview & delivery tokens</p>
        </Card>
      </div>

      {/* Collections Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold text-ink-950">Collections</h2>
          {stats && stats.totalEntries === 0 ? (
            <Button size="sm" variant="secondary" onClick={handleSeed}>
              <SparklesIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Load Starter Content
            </Button>
          ) : null}
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {(stats?.collections ?? []).map((col) => (
            <Card
              key={col.slug}
              className="flex flex-col justify-between p-5 transition-colors hover:border-linen-300"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Link
                    to="/collections/$collection"
                    params={{ collection: col.slug }}
                    className="font-serif text-lg font-semibold text-ink-950 hover:text-indigo-600"
                  >
                    {col.label}
                  </Link>
                  <Badge tone="indigo">{col.total} entries</Badge>
                </div>
                <div className="flex items-center gap-3 text-xs text-ink-500">
                  <span>{col.published} published</span>
                  <span>·</span>
                  <span>{col.drafts} drafts</span>
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-linen-200 pt-3.5">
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
                  className="inline-flex items-center gap-1 text-xs font-medium text-ink-600 hover:text-ink-950"
                >
                  <PlusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  Create
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Recent Activity */}
      <section className="space-y-3">
        <h2 className="font-serif text-xl font-semibold text-ink-950">Recently Edited</h2>
        <Card className="divide-y divide-linen-200 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-ink-500">Loading recent entries…</div>
          ) : !stats || stats.recentEntries.length === 0 ? (
            <div className="p-8 text-center text-sm text-ink-500">
              No entries yet. Create your first entry from any collection above.
            </div>
          ) : (
            stats.recentEntries.map((entry) => (
              <Link
                key={entry.id}
                to="/entries/$entryId"
                params={{ entryId: entry.id }}
                className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-linen-50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink-950">{entry.title}</p>
                  <p className="mt-0.5 flex items-center gap-2 text-xs text-ink-500">
                    <span className="font-mono text-[11px]">
                      /{entry.collection}/{entry.slug}
                    </span>
                    <span>·</span>
                    <span>Updated {formatRelativeDate(entry.updatedAt)}</span>
                  </p>
                </div>
                <StatusBadge status={entry.status} />
              </Link>
            ))
          )}
        </Card>
      </section>
    </div>
  );
}
