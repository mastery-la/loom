import { getCollectionDefinition } from "@loom/schema";
import {
  Card,
  EmptyState,
  Input,
  ListRowSkeleton,
  PageHeader,
  StatusBadge,
  buttonVariants,
  cn,
} from "@loom/ui";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronRightIcon, FileTextIcon, PlusIcon, SearchIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { studioApi } from "../lib/api.ts";

import type { CollectionEntry, EntryStatus } from "@loom/schema";

type StatusFilter = EntryStatus | "all";

interface CollectionSearchParams {
  readonly status?: StatusFilter;
  readonly q?: string;
}

function parseStatusFilter(value: unknown): StatusFilter | undefined {
  if (value === "published" || value === "draft" || value === "archived") {
    return value;
  }
  return undefined;
}

export const Route = createFileRoute("/collections/$collection/")({
  validateSearch: (search): CollectionSearchParams => {
    const status = parseStatusFilter(search["status"]);
    const q = typeof search["q"] === "string" && search["q"] !== "" ? search["q"] : undefined;
    return {
      ...(status ? { status } : null),
      ...(q ? { q } : null),
    };
  },
  component: CollectionListPage,
});

const STATUS_FILTERS: ReadonlyArray<{
  readonly label: string;
  readonly value: StatusFilter;
}> = [
  { label: "All", value: "all" },
  { label: "Published", value: "published" },
  { label: "Drafts", value: "draft" },
  { label: "Archived", value: "archived" },
];

const entryDateFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

function CollectionListPage() {
  const { collection } = Route.useParams();
  const searchParams = Route.useSearch();
  const status: StatusFilter = searchParams.status ?? "all";
  const search = searchParams.q ?? "";
  const navigate = Route.useNavigate();
  const def = getCollectionDefinition(collection);

  const [entries, setEntries] = useState<Array<CollectionEntry>>([]);
  const [total, setTotal] = useState(0);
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
        title={def.label}
        description={def.description}
        actions={
          <Link
            to="/collections/$collection/new"
            params={{ collection: def.slug }}
            className={buttonVariants({ variant: "solid" })}
          >
            <PlusIcon className="h-3.5 w-3.5" aria-hidden="true" />
            New {def.singularLabel}
          </Link>
        }
      />

      {/* Segmented Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filter entries by status"
          className="inline-flex items-center gap-0.5 rounded-[10px] bg-black/[0.06] p-0.5"
        >
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              aria-pressed={status === filter.value}
              onClick={() => {
                setLoading(true);
                void navigate({
                  search: (prev) => ({
                    ...prev,
                    status: filter.value === "all" ? undefined : filter.value,
                  }),
                  replace: true,
                });
              }}
              className={cn(
                "focus-visible:outline-accent cursor-pointer rounded-[8px] px-3 py-1 text-xs font-medium transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1",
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
          <SearchIcon
            aria-hidden="true"
            className="text-label-tertiary pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
          />
          <Input
            name="collectionSearch"
            aria-label={`Search ${def.label.toLowerCase()}`}
            autoComplete="off"
            placeholder={`Search ${def.label.toLowerCase()}…`}
            className="pl-9"
            value={search}
            onValueChange={(next) => {
              void navigate({
                search: (prev) => ({ ...prev, q: next || undefined }),
                replace: true,
              });
            }}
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
          icon={<FileTextIcon className="h-5 w-5" aria-hidden="true" />}
          title={`No ${def.label.toLowerCase()} found`}
          description={
            search
              ? `No entries matched “${search}”. Try clearing your search filter.`
              : `Start by creating your first ${def.singularLabel.toLowerCase()}.`
          }
          action={
            <Link
              to="/collections/$collection/new"
              params={{ collection: def.slug }}
              className={buttonVariants({ variant: "solid" })}
            >
              <PlusIcon className="h-3.5 w-3.5" aria-hidden="true" />
              New {def.singularLabel}
            </Link>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="bg-surface-subtle text-label-secondary flex items-center justify-between border-b border-black/[0.06] px-5 py-2.5 text-[11px] font-medium">
            <span className="tabular-nums">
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
                className="group focus-visible:outline-accent flex items-center justify-between gap-4 px-5 py-3.5 transition-colors duration-150 hover:bg-black/[0.02] focus-visible:outline-2 focus-visible:-outline-offset-2"
              >
                <div className="min-w-0">
                  <p className="text-label-primary truncate text-[14px] font-medium tracking-[-0.01em]">
                    {entry.title}
                  </p>
                  <p className="text-label-secondary mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono text-[11px]">/{entry.slug}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Updated {entryDateFormatter.format(new Date(entry.updatedAt))}
                    </span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2.5">
                  <StatusBadge status={entry.status} />
                  <ChevronRightIcon
                    className="text-label-tertiary group-hover:text-label-primary h-4 w-4 transition-transform duration-150 ease-[var(--ease-out)] group-hover:translate-x-0.5 motion-reduce:transform-none"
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
