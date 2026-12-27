import {
  loomConfig,
  type CollectionDefinition,
  type CollectionEntry,
  type EntryRevision,
  type EntryStatus,
  type FieldDefinition,
} from "@loom/schema";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  ModalDialog,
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
import * as React from "react";
import { FieldRenderer } from "../components/field-renderer.tsx";
import { StudioApiError, studioApi } from "../lib/api.ts";

export const Route = createFileRoute("/entries/$entryId")({
  component: EntryEditorPage,
});

function EntryEditorPage() {
  const { entryId } = Route.useParams();
  const navigate = useNavigate();

  const [entry, setEntry] = React.useState<CollectionEntry | null>(null);
  const [values, setValues] = React.useState<Record<string, unknown>>({});
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [revisionsOpen, setRevisionsOpen] = React.useState(false);
  const [revisions, setRevisions] = React.useState<EntryRevision[]>([]);

  const loadEntry = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await studioApi.getEntry(entryId);
      setEntry(res.entry);
      setValues({ ...res.entry.data });
    } catch (err) {
      loomToast("Entry not found", {
        description: err instanceof Error ? err.message : "Could not load entry",
      });
    } finally {
      setLoading(false);
    }
  }, [entryId]);

  React.useEffect(() => {
    void loadEntry();
  }, [loadEntry]);

  const loadRevisions = async () => {
    try {
      const res = await studioApi.listRevisions(entryId);
      setRevisions(res.revisions);
    } catch {
      setRevisions([]);
    }
  };

  if (loading) {
    return <Card className="p-10 text-center text-sm text-ink-500">Loading editor…</Card>;
  }

  if (!entry) {
    return (
      <Card className="p-10 text-center">
        <p className="font-serif text-xl text-ink-950">Entry not found</p>
        <Link to="/" className="mt-4 inline-block text-sm font-semibold text-indigo-600">
          Return to Overview
        </Link>
      </Card>
    );
  }

  const def = (loomConfig.collections as unknown as Record<string, CollectionDefinition>)[
    entry.collection
  ];
  if (!def) {
    return <Card className="p-10 text-center text-sm text-ink-500">Unknown collection schema.</Card>;
  }

  const handleSave = async (nextStatus?: EntryStatus) => {
    setSaving(true);
    setFieldErrors({});
    try {
      const res = await studioApi.updateEntry(entry.id, {
        status: nextStatus ?? entry.status,
        data: values,
      });
      setEntry(res.entry);
      setValues({ ...res.entry.data });
      loomToast(
        nextStatus === "published"
          ? "Published changes"
          : nextStatus === "draft"
            ? "Moved to draft"
            : "Saved changes",
        { description: res.entry.title },
      );
    } catch (err) {
      if (err instanceof StudioApiError && err.fields) {
        setFieldErrors(err.fields);
      }
      loomToast("Could not save entry", {
        description: err instanceof Error ? err.message : "Validation failed",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await studioApi.deleteEntry(entry.id);
      loomToast("Entry deleted", { description: entry.title });
      await navigate({
        to: "/collections/$collection",
        params: { collection: entry.collection },
      });
    } catch (err) {
      loomToast("Delete failed", {
        description: err instanceof Error ? err.message : "Could not delete entry",
      });
    }
  };

  const handleRestore = async (revisionId: string) => {
    try {
      const res = await studioApi.restoreRevision(entry.id, revisionId);
      setEntry(res.entry);
      setValues({ ...res.entry.data });
      setRevisionsOpen(false);
      loomToast("Revision restored");
    } catch (err) {
      loomToast("Restore failed", {
        description: err instanceof Error ? err.message : "Could not restore revision",
      });
    }
  };

  const allFields = Object.entries(def.fields) as [string, FieldDefinition][];
  const primaryFields = allFields.filter(
    ([, f]) => f.kind === "text" || f.kind === "textarea" || f.kind === "richText" || f.kind === "media",
  );
  const sidebarFields = allFields.filter(
    ([, f]) =>
      f.kind !== "text" && f.kind !== "textarea" && f.kind !== "richText" && f.kind !== "media",
  );

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-4 border-b border-linen-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <Link
            to="/collections/$collection"
            params={{ collection: def.slug }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 hover:text-ink-950"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {def.label}
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-serif text-2xl font-semibold text-ink-950 sm:text-3xl">
              {entry.title}
            </h1>
            <StatusBadge status={entry.status} />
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
            <HistoryIcon className="h-4 w-4" aria-hidden="true" />
            Revisions
          </Button>

          <Button variant="secondary" disabled={saving} onClick={() => handleSave()}>
            <SaveIcon className="h-4 w-4" aria-hidden="true" />
            Save
          </Button>

          {entry.status === "published" ? (
            <Button variant="secondary" disabled={saving} onClick={() => handleSave("draft")}>
              Unpublish
            </Button>
          ) : (
            <Button variant="solid" disabled={saving} onClick={() => handleSave("published")}>
              <CheckIcon className="h-4 w-4" aria-hidden="true" />
              Publish
            </Button>
          )}
        </div>
      </div>

      {/* 2-Column Editorial Workspace */}
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Card className="space-y-6 p-6 sm:p-7">
          {primaryFields.map(([name, field]) => (
            <FieldRenderer
              key={name}
              name={name}
              field={field}
              value={values[name]}
              allValues={values}
              error={fieldErrors[name]}
              onChange={(next) => {
                setValues((prev) => ({ ...prev, [name]: next }));
                if (fieldErrors[name]) {
                  setFieldErrors((prev) => {
                    const copy = { ...prev };
                    delete copy[name];
                    return copy;
                  });
                }
              }}
            />
          ))}
        </Card>

        <div className="space-y-5">
          {sidebarFields.length > 0 ? (
            <Card className="space-y-5 p-5">
              <p className="text-xs font-semibold tracking-wider text-ink-500 uppercase">
                Details & Metadata
              </p>
              {sidebarFields.map(([name, field]) => (
                <FieldRenderer
                  key={name}
                  name={name}
                  field={field}
                  value={values[name]}
                  allValues={values}
                  error={fieldErrors[name]}
                  onChange={(next) => {
                    setValues((prev) => ({ ...prev, [name]: next }));
                    if (fieldErrors[name]) {
                      setFieldErrors((prev) => {
                        const copy = { ...prev };
                        delete copy[name];
                        return copy;
                      });
                    }
                  }}
                />
              ))}
            </Card>
          ) : null}

          <Card className="space-y-3 p-5 text-xs text-ink-500">
            <p className="font-semibold tracking-wider text-ink-500 uppercase">Document Info</p>
            <div className="flex items-center justify-between">
              <span>Endpoint</span>
              <code className="font-mono text-[11px] text-indigo-700">
                /api/content/{entry.collection}/{entry.slug}
              </code>
            </div>
            <div className="flex items-center justify-between">
              <span>Last updated</span>
              <span>{new Date(entry.updatedAt).toLocaleString()}</span>
            </div>
            {entry.publishedAt ? (
              <div className="flex items-center justify-between">
                <span>Published</span>
                <span>{new Date(entry.publishedAt).toLocaleDateString()}</span>
              </div>
            ) : null}

            <div className="border-t border-linen-200 pt-3">
              <ConfirmDialog
                title={`Delete “${entry.title}”?`}
                description="This permanently removes the entry and all of its revision snapshots from D1."
                confirmLabel="Delete entry"
                onConfirm={handleDelete}
                trigger={
                  <Button variant="ghost" size="sm" className="w-full text-terracotta-600 hover:bg-terracotta-100">
                    <Trash2Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete {def.singularLabel}
                  </Button>
                }
              />
            </div>
          </Card>
        </div>
      </div>

      {/* Revision History Modal */}
      <ModalDialog
        open={revisionsOpen}
        onOpenChange={setRevisionsOpen}
        title="Revision History"
        description="Every save creates an immutable snapshot in D1. Restore any previous version with one click."
      >
        <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
          {revisions.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-500">No revisions recorded yet.</p>
          ) : (
            revisions.map((rev) => (
              <div
                key={rev.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-linen-200 bg-linen-50/70 px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge tone="indigo">v{rev.version}</Badge>
                    <StatusBadge status={rev.status} />
                  </div>
                  <p className="mt-1 truncate text-sm font-medium text-ink-900">{rev.title}</p>
                  <p className="text-[11px] text-ink-500">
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
