import {
  loomConfig,
  type CollectionDefinition,
  type CollectionEntry,
  type EntryStatus,
} from "@loom/schema";
import {
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  StatusBadge,
  cn,
} from "@loom/ui";
import { Link, createFileRoute } from "@tanstack/react-router";
import { FileTextIcon, PlusIcon, SearchIcon } from "lucide-react";
import * as React from "react";
import { studioApi } from "../lib/api.ts";

export const Route = createFileRoute("/collections/$collection/")({
  component: CollectionListPage,
});

const STATUS_FILTERS: ReadonlyArray<{ label: string; value: EntryStatus | "all" }> = [
  { label: "All", value: "all" },
  { label: "Published", value: "published" },
  { label: "Drafts", value: "draft" },
  { label: "Archived", value: "archived" },
];

function CollectionListPage() {
  const { collection } = Route.useParams();
  const def = (loomConfig.collections as unknown as Record<string, CollectionDefinition>)[
    collection
  ];

  const [entries, setEntries] = React.useState<CollectionEntry[]>([]);
  const [total, setTotal] = React.useState(0);
  const [status, setStatus] = React.useState<EntryStatus | "all">("all");
  const [search, setSearch] = React.useState("");
  const [loading, setLoading] = React.useState(true);

  const loadEntries = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await studioApi.listEntries(collection, {
        status: status === "all" ? undefined : status,
        search: search.trim() || undefined,
      });
      setEntries(res.entries);
      setTotal(res.total);
    } catch {
      setEntries([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [collection, status, search]);

  React.useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  if (!def) {
    return (
      <Card className="p-8 text-center">
        <p className="font-serif text-xl text-ink-950">Unknown collection “{collection}”</p>
        <p className="mt-2 text-sm text-ink-500">
          Add it in <code className="font-mono">packages/schema/src/loom.config.ts</code>.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Collection"
        title={def.label}
        description={def.description}
        actions={
          <Link to="/collections/$collection/new" params={{ collection: def.slug }}>
            <Button variant="solid">
              <PlusIcon className="h-4 w-4" aria-hidden="true" />
              New {def.singularLabel}
            </Button>
          </Link>
        }
      />

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex items-center gap-1 rounded-xl bg-linen-200/80 p-1">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setStatus(filter.value)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                status === filter.value
                  ? "bg-white text-ink-950 shadow-2xs"
                  : "text-ink-600 hover:text-ink-950",
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <Input
            placeholder={`Search ${def.label.toLowerCase()}…`}
            className="pl-9"
            value={search}
            onValueChange={setSearch}
          />
        </div>
      </div>

      {/* Entries Table */}
      {loading ? (
        <Card className="p-10 text-center text-sm text-ink-500">Loading {def.label}…</Card>
      ) : entries.length === 0 ? (
        <EmptyState
          icon={<FileTextIcon className="h-5 w-5" />}
          title={`No ${def.label.toLowerCase()} yet`}
          description={`Start by creating your first ${def.singularLabel.toLowerCase()}.`}
          action={
            <Link to="/collections/$collection/new" params={{ collection: def.slug }}>
              <Button variant="solid">
                <PlusIcon className="h-4 w-4" aria-hidden="true" />
                Create {def.singularLabel}
              </Button>
            </Link>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-linen-200 bg-linen-50/80 px-5 py-2.5 text-[11px] font-semibold tracking-wider text-ink-500 uppercase">
            <span>Title & Slug ({total})</span>
            <span>Status</span>
          </div>
          <div className="divide-y divide-linen-200">
            {entries.map((entry) => (
              <Link
                key={entry.id}
                to="/entries/$entryId"
                params={{ entryId: entry.id }}
                className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-linen-50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink-950">{entry.title}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink-500">
                    <span className="font-mono text-[11px] text-indigo-700">/{entry.slug}</span>
                    <span>·</span>
                    <span>
                      Updated{" "}
                      {new Date(entry.updatedAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </p>
                </div>
                <StatusBadge status={entry.status} />
              </Link>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
