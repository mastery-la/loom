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
        <p className="text-label-primary text-lg font-semibold">
          Unknown collection “{collection}”
        </p>
        <p className="text-label-secondary mt-2 text-sm">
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
              <PlusIcon className="h-3.5 w-3.5" aria-hidden="true" />
              New {def.singularLabel}
            </Button>
          </Link>
        }
      />

      {/* Segmented Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex items-center gap-0.5 rounded-[10px] bg-black/[0.06] p-0.5">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => {
                setLoading(true);
                setStatus(filter.value);
              }}
              className={cn(
                "cursor-pointer rounded-[8px] px-3 py-1 text-xs font-medium transition-all",
                status === filter.value
                  ? "text-label-primary bg-white shadow-[0_1px_2px_rgba(0,0,0,0.1)]"
                  : "text-label-secondary hover:text-label-primary",
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-68">
          <SearchIcon className="text-label-tertiary pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
          <Input
            placeholder={`Search ${def.label.toLowerCase()}…`}
            className="pl-9"
            value={search}
            onValueChange={setSearch}
          />
        </div>
      </div>

      {/* Entries List */}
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
                <PlusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                New {def.singularLabel}
              </Button>
            </Link>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="bg-surface-subtle text-label-secondary flex items-center justify-between border-b border-black/[0.06] px-5 py-2.5 text-[11px] font-medium">
            <span>
              {total} {total === 1 ? def.singularLabel.toLowerCase() : def.label.toLowerCase()}
            </span>
            <span>Status</span>
          </div>
          <div className="divide-y divide-black/[0.06]">
            {entries.map((entry) => (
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
                  <p className="text-label-secondary mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono text-[11px]">/{entry.slug}</span>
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
                    className="text-label-tertiary group-hover:text-label-primary h-4 w-4 transition-transform group-hover:translate-x-0.5"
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
