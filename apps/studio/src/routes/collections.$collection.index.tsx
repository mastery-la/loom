import { getCollectionDefinition } from "@loom/schema";
import {
  Button,
  Card,
  EmptyState,
  Input,
  ListRowSkeleton,
  PageHeader,
  StatusBadge,
  cn,
} from "@loom/ui";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronRightIcon, FileTextIcon, PlusIcon, SearchIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { studioApi } from "../lib/api.ts";

import type { CollectionEntry, EntryStatus } from "@loom/schema";

export const Route = createFileRoute("/collections/$collection/")({
  component: CollectionListPage,
});

const STATUS_FILTERS: ReadonlyArray<{
  readonly label: string;
  readonly value: EntryStatus | "all";
}> = [
  { label: "All", value: "all" },
  { label: "Published", value: "published" },
  { label: "Drafts", value: "draft" },
  { label: "Archived", value: "archived" },
];

function CollectionListPage() {
  const { collection } = Route.useParams();
  const def = getCollectionDefinition(collection);

  const [entries, setEntries] = useState<Array<CollectionEntry>>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<EntryStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await studioApi.listEntries(collection, {
          status: status === "all" ? undefined : status,
          search: search.trim() || undefined,
        });
        if (!cancelled) {
          setEntries(res.entries);
          setTotal(res.total);
        }
      } catch {
        if (!cancelled) {
          setEntries([]);
          setTotal(0);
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
  }, [collection, status, search]);

  if (!def) {
    return (
      <Card className="p-8 text-center">
        <p className="text-ink-950 font-serif text-xl">Unknown collection “{collection}”</p>
        <p className="text-ink-500 mt-2 text-sm">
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
        <div className="bg-linen-200/80 inline-flex items-center gap-1 rounded-xl p-1">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => {
                setLoading(true);
                setStatus(filter.value);
              }}
              className={cn(
                "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                status === filter.value
                  ? "text-ink-950 bg-white shadow-2xs"
                  : "text-ink-600 hover:text-ink-950",
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <SearchIcon className="text-ink-400 pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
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
        <Card className="overflow-hidden">
          <ListRowSkeleton rows={5} />
        </Card>
      ) : entries.length === 0 ? (
        <EmptyState
          icon={<FileTextIcon className="h-5 w-5" />}
          title={`No ${def.label.toLowerCase()} found`}
          description={
            search
              ? `No entries matched “${search}”. Try clearing your search filter.`
              : `Start by creating your first ${def.singularLabel.toLowerCase()}.`
          }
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
          <div className="border-linen-200 bg-linen-50/80 text-ink-500 flex items-center justify-between border-b px-5 py-2.5 text-[11px] font-semibold tracking-wider uppercase">
            <span>Title & Slug ({total})</span>
            <span>Status</span>
          </div>
          <div className="divide-linen-200 divide-y">
            {entries.map((entry) => (
              <Link
                key={entry.id}
                to="/entries/$entryId"
                params={{ entryId: entry.id }}
                className="group hover:bg-linen-50 flex items-center justify-between gap-4 px-5 py-4 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-ink-950 truncate text-sm font-semibold group-hover:text-indigo-700">
                    {entry.title}
                  </p>
                  <p className="text-ink-500 mt-0.5 flex flex-wrap items-center gap-2 text-xs">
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
        </Card>
      )}
    </div>
  );
}
