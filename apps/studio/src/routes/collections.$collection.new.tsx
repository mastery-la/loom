import {
  loomConfig,
  slugify,
  type CollectionDefinition,
  type EntryStatus,
  type FieldDefinition,
} from "@loom/schema";
import { Button, Card, PageHeader, loomToast } from "@loom/ui";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeftIcon, CheckIcon, SaveIcon } from "lucide-react";
import * as React from "react";
import { FieldRenderer } from "../components/field-renderer.tsx";
import { StudioApiError, studioApi } from "../lib/api.ts";

export const Route = createFileRoute("/collections/$collection/new")({
  component: NewEntryPage,
});

function NewEntryPage() {
  const { collection } = Route.useParams();
  const navigate = useNavigate();
  const def = (loomConfig.collections as unknown as Record<string, CollectionDefinition>)[
    collection
  ];

  const [values, setValues] = React.useState<Record<string, unknown>>(() => {
    const initial: Record<string, unknown> = {};
    if (def) {
      for (const [key, field] of Object.entries(def.fields)) {
        initial[key] = field.defaultValue ?? (field.kind === "boolean" ? false : "");
      }
    }
    return initial;
  });
  const [slugTouched, setSlugTouched] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);

  if (!def) {
    return (
      <Card className="p-8 text-center">
        <p className="font-serif text-xl text-ink-950">Collection “{collection}” not found.</p>
      </Card>
    );
  }

  const handleFieldChange = (name: string, next: unknown) => {
    setValues((prev) => {
      const updated = { ...prev, [name]: next };
      if (name === def.titleField && def.slugField && !slugTouched && typeof next === "string") {
        updated[def.slugField] = slugify(next);
      }
      return updated;
    });
    if (name === def.slugField) {
      setSlugTouched(true);
    }
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    }
  };

  const handleCreate = async (status: EntryStatus) => {
    setSaving(true);
    setFieldErrors({});
    try {
      const res = await studioApi.createEntry(def.slug, {
        status,
        data: values,
      });
      loomToast(status === "published" ? `${def.singularLabel} published` : "Draft created", {
        description: res.entry.title,
      });
      await navigate({ to: "/entries/$entryId", params: { entryId: res.entry.id } });
    } catch (err) {
      if (err instanceof StudioApiError && err.fields) {
        setFieldErrors(err.fields);
      }
      loomToast("Could not create entry", {
        description: err instanceof Error ? err.message : "Validation failed",
      });
    } finally {
      setSaving(false);
    }
  };

  const fieldEntries = Object.entries(def.fields) as [string, FieldDefinition][];

  return (
    <div className="space-y-6">
      <Link
        to="/collections/$collection"
        params={{ collection: def.slug }}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 hover:text-ink-950"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" aria-hidden="true" />
        Back to {def.label}
      </Link>

      <PageHeader
        eyebrow={def.label}
        title={`New ${def.singularLabel}`}
        description={def.description}
        actions={
          <>
            <Button variant="secondary" disabled={saving} onClick={() => handleCreate("draft")}>
              <SaveIcon className="h-4 w-4" aria-hidden="true" />
              Save Draft
            </Button>
            <Button variant="solid" disabled={saving} onClick={() => handleCreate("published")}>
              <CheckIcon className="h-4 w-4" aria-hidden="true" />
              Publish Now
            </Button>
          </>
        }
      />

      <Card className="space-y-6 p-6 sm:p-8">
        {fieldEntries.map(([name, field]) => (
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
    </div>
  );
}
