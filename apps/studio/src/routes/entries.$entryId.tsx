import { getCollectionDefinition } from "@loom/schema";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Kbd,
  ModalDialog,
  Skeleton,
  StatusBadge,
  loomToast,
} from "@loom/ui";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeftIcon,
  CheckIcon,
  HistoryIcon,
  RotateCcwIcon,
  SaveIcon,
  Trash2Icon,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { FieldRenderer } from "../components/field-renderer.tsx";
import { isStudioApiError, studioApi } from "../lib/api.ts";

import type {
  CollectionEntry,
  EntryData,
  EntryRevision,
  EntryStatus,
  FieldValue,
} from "@loom/schema";

export const Route = createFileRoute("/entries/$entryId")({
  component: EntryEditorPage,
});

function EntryEditorPage() {
  const { entryId } = Route.useParams();
  const navigate = useNavigate();

  const [entry, setEntry] = useState<CollectionEntry | null>(null);
  const [values, setValues] = useState<EntryData>({});
  const [dirty, setDirty] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [revisions, setRevisions] = useState<Array<EntryRevision>>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await studioApi.getEntry(entryId);
        if (!cancelled) {
          setEntry(res.entry);
          setValues({ ...res.entry.data });
          setDirty(false);
        }
      } catch (error) {
        if (!cancelled) {
          loomToast("Entry not found", {
            description: error instanceof Error ? error.message : "Could not load entry",
          });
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
  }, [entryId]);

  const handleSave = useCallback(
    async (nextStatus?: EntryStatus) => {
      if (!entry) {
        return;
      }
      setSaving(true);
      setFieldErrors({});
      try {
        const res = await studioApi.updateEntry(entry.id, {
          status: nextStatus ?? entry.status,
          data: values,
        });
        setEntry(res.entry);
        setValues({ ...res.entry.data });
        setDirty(false);
        loomToast(
          nextStatus === "published"
            ? "Published"
            : nextStatus === "draft"
              ? "Moved to draft"
              : "Saved",
          { description: res.entry.title },
        );
      } catch (error) {
        if (isStudioApiError(error) && error.fields) {
          setFieldErrors(error.fields);
        }
        loomToast("Could not save entry", {
          description: error instanceof Error ? error.message : "Validation failed",
        });
      } finally {
        setSaving(false);
      }
    },
    [entry, values],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (!saving && entry) {
          void handleSave();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [entry, handleSave, saving]);

  const loadRevisions = async () => {
    try {
      const res = await studioApi.listRevisions(entryId);
      setRevisions(res.revisions);
    } catch {
      setRevisions([]);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-11 w-64" />
        <div className="grid gap-5 lg:grid-cols-[1fr_19rem]">
          <Card className="space-y-5 p-6">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-64 w-full" />
          </Card>
          <Card className="space-y-4 p-5">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </Card>
        </div>
      </div>
    );
  }

  if (!entry) {
    return (
      <Card className="p-10 text-center">
        <p className="text-label-primary text-lg font-semibold">Entry not found</p>
        <Link to="/" className="text-accent mt-3 inline-block text-sm font-medium hover:underline">
          Return to Overview
        </Link>
      </Card>
    );
  }

  const def = getCollectionDefinition(entry.collection);
  if (!def) {
    return (
      <Card className="text-label-secondary p-10 text-center text-sm">
        Unknown collection schema.
      </Card>
    );
  }

  const handleDelete = async () => {
    try {
      await studioApi.deleteEntry(entry.id);
      loomToast("Entry deleted", { description: entry.title });
      await navigate({
        to: "/collections/$collection",
        params: { collection: entry.collection },
      });
    } catch (error) {
      loomToast("Delete failed", {
        description: error instanceof Error ? error.message : "Could not delete entry",
      });
    }
  };

  const handleRestore = async (revisionId: string) => {
    try {
      const res = await studioApi.restoreRevision(entry.id, revisionId);
      setEntry(res.entry);
      setValues({ ...res.entry.data });
      setDirty(false);
      setRevisionsOpen(false);
      loomToast("Revision restored");
    } catch (error) {
      loomToast("Restore failed", {
        description: error instanceof Error ? error.message : "Could not restore revision",
      });
    }
  };

  const handleFieldChange = (name: string, next: FieldValue | undefined) => {
    setValues((prev) => ({ ...prev, [name]: next }));
    setDirty(true);
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    }
  };

  const allFields = Object.entries(def.fields);
  const primaryFields = allFields.filter(
    ([, f]) =>
      f.kind === "text" || f.kind === "textarea" || f.kind === "richText" || f.kind === "media",
  );
  const sidebarFields = allFields.filter(
    ([, f]) =>
      f.kind !== "text" && f.kind !== "textarea" && f.kind !== "richText" && f.kind !== "media",
  );

  return (
    <div className="space-y-6">
      {/* Frosted Sticky Toolbar */}
      <div className="bg-canvas/85 sticky top-13 z-10 -mx-2 flex flex-col gap-3 border-b border-black/[0.06] px-2 pt-1 pb-4 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between lg:top-0 lg:pt-2">
        <div className="space-y-1">
          <Link
            to="/collections/$collection"
            params={{ collection: def.slug }}
            className="text-accent inline-flex items-center gap-1 text-xs font-medium hover:underline"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {def.label}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-label-primary text-[22px] leading-tight font-semibold tracking-[-0.025em] sm:text-2xl">
              {entry.title}
            </h1>
            <StatusBadge status={entry.status} />
            {dirty ? <Badge tone="amber">Unsaved</Badge> : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setRevisionsOpen(true);
              void loadRevisions();
            }}
          >
            <HistoryIcon className="h-3.5 w-3.5" aria-hidden="true" />
            History
          </Button>

          <Button variant="secondary" disabled={saving} onClick={() => handleSave()}>
            <SaveIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saving ? "Saving…" : "Save"}</span>
            <Kbd className="hidden sm:inline-flex">⌘S</Kbd>
          </Button>

          {entry.status === "published" ? (
            <Button variant="secondary" disabled={saving} onClick={() => handleSave("draft")}>
              Unpublish
            </Button>
          ) : (
            <Button variant="solid" disabled={saving} onClick={() => handleSave("published")}>
              <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Publish
            </Button>
          )}
        </div>
      </div>

      {/* 2-Column Workspace */}
      <div className="grid gap-5 lg:grid-cols-[1fr_19rem]">
        <Card className="space-y-6 p-6">
          {primaryFields.map(([name, field]) => (
            <FieldRenderer
              key={name}
              name={name}
              field={field}
              value={values[name]}
              allValues={values}
              error={fieldErrors[name]}
              onChange={(next) => handleFieldChange(name, next)}
            />
          ))}
        </Card>

        <div className="space-y-4">
          {sidebarFields.length > 0 ? (
            <Card className="space-y-5 p-5">
              <p className="text-label-secondary text-xs font-medium">Details</p>
              {sidebarFields.map(([name, field]) => (
                <FieldRenderer
                  key={name}
                  name={name}
                  field={field}
                  value={values[name]}
                  allValues={values}
                  error={fieldErrors[name]}
                  onChange={(next) => handleFieldChange(name, next)}
                />
              ))}
            </Card>
          ) : null}

          <Card className="text-label-secondary space-y-2.5 p-5 text-xs">
            <p className="text-label-primary font-medium">Document Info</p>
            <div className="flex items-center justify-between gap-2">
              <span>Endpoint</span>
              <code className="text-label-primary truncate font-mono text-[11px]">
                /api/content/{entry.collection}/{entry.slug}
              </code>
            </div>
            <div className="flex items-center justify-between">
              <span>Updated</span>
              <span className="tabular-nums">{new Date(entry.updatedAt).toLocaleString()}</span>
            </div>
            {entry.publishedAt ? (
              <div className="flex items-center justify-between">
                <span>Published</span>
                <span className="tabular-nums">
                  {new Date(entry.publishedAt).toLocaleDateString()}
                </span>
              </div>
            ) : null}

            <div className="border-t border-black/[0.06] pt-3">
              <ConfirmDialog
                title={`Delete “${entry.title}”?`}
                description="This permanently removes the entry and all of its revision snapshots from D1."
                confirmLabel="Delete"
                onConfirm={handleDelete}
                trigger={
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-system-red hover:bg-system-red-soft hover:text-system-red w-full"
                  >
                    <Trash2Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete {def.singularLabel}
                  </Button>
                }
              />
            </div>
          </Card>
        </div>
      </div>

      {/* Revision History Sheet */}
      <ModalDialog
        open={revisionsOpen}
        onOpenChange={setRevisionsOpen}
        title="Revision History"
        description="Every save records an immutable snapshot in D1."
      >
        <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
          {revisions.length === 0 ? (
            <p className="text-label-secondary py-6 text-center text-sm">
              No revisions recorded yet.
            </p>
          ) : (
            revisions.map((rev) => (
              <div
                key={rev.id}
                className="bg-surface-subtle flex items-center justify-between gap-3 rounded-xl border border-black/[0.06] px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge tone="blue">v{rev.version}</Badge>
                    <StatusBadge status={rev.status} />
                  </div>
                  <p className="text-label-primary mt-1 truncate text-[13px] font-medium">
                    {rev.title}
                  </p>
                  <p className="text-label-secondary text-[11px] tabular-nums">
                    {new Date(rev.createdAt).toLocaleString()}
                  </p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => handleRestore(rev.id)}>
                  <RotateCcwIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  Restore
                </Button>
              </div>
            ))
          )}
        </div>
      </ModalDialog>
    </div>
  );
}
