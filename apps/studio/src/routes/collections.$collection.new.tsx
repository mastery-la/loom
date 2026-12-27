import { getCollectionDefinition, slugify } from "@loom/schema";
import { Button, Card, PageHeader, loomToast } from "@loom/ui";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeftIcon, CheckIcon, SaveIcon } from "lucide-react";
import { useState } from "react";

import { FieldRenderer } from "../components/field-renderer.tsx";
import { isStudioApiError, studioApi } from "../lib/api.ts";

import type { EntryData, EntryStatus, FieldValue } from "@loom/schema";

export const Route = createFileRoute("/collections/$collection/new")({
  component: NewEntryPage,
});

function NewEntryPage() {
  const { collection } = Route.useParams();
  const navigate = useNavigate();
  const def = getCollectionDefinition(collection);

  const [values, setValues] = useState<EntryData>(() => {
    const initial: EntryData = {};
    if (def) {
      for (const [key, field] of Object.entries(def.fields)) {
        initial[key] = field.defaultValue ?? (field.kind === "boolean" ? false : "");
      }
    }
    return initial;
  });
  const [slugTouched, setSlugTouched] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  if (!def) {
    return (
      <Card className="p-8 text-center">
        <p className="text-ink-950 font-serif text-xl">Collection “{collection}” not found.</p>
      </Card>
    );
  }

  const handleFieldChange = (name: string, next: FieldValue | undefined) => {
    setValues((prev) => {
      const updated: EntryData = { ...prev, [name]: next };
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
    } catch (error) {
      if (isStudioApiError(error) && error.fields) {
        setFieldErrors(error.fields);
      }
      loomToast("Could not create entry", {
        description: error instanceof Error ? error.message : "Validation failed",
      });
    } finally {
      setSaving(false);
    }
  };

  const fieldEntries = Object.entries(def.fields);

  return (
    <div className="space-y-6">
      <Link
        to="/collections/$collection"
        params={{ collection: def.slug }}
        className="text-ink-500 hover:text-ink-950 inline-flex items-center gap-1.5 text-xs font-semibold"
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
