import { getGlobalDefinition } from "@loom/schema";
import { Badge, Button, Card, Kbd, PageHeader, Skeleton, loomToast } from "@loom/ui";
import { createFileRoute } from "@tanstack/react-router";
import { SaveIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { FieldRenderer } from "../components/field-renderer.tsx";
import { isStudioApiError, studioApi } from "../lib/api.ts";

import type { EntryData } from "@loom/schema";

export const Route = createFileRoute("/globals/$slug")({
  component: GlobalEditorPage,
});

function GlobalEditorPage() {
  const { slug } = Route.useParams();
  const def = getGlobalDefinition(slug);

  const [values, setValues] = useState<EntryData>({});
  const [dirty, setDirty] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await studioApi.getGlobal(slug);
        if (active) {
          setValues({ ...res.global.data });
          setDirty(false);
        }
      } catch {
        if (active) {
          setValues({});
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!dirty) {
      return;
    }
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const handleSave = useCallback(async () => {
    if (!def) {
      return;
    }
    setSaving(true);
    setFieldErrors({});
    try {
      const res = await studioApi.saveGlobal(def.slug, values);
      setValues({ ...res.global.data });
      setDirty(false);
      loomToast(`${def.label} saved`);
    } catch (error) {
      if (isStudioApiError(error) && error.fields) {
        setFieldErrors(error.fields);
      }
      loomToast("Could not save global", {
        description: error instanceof Error ? error.message : "Validation failed",
      });
    } finally {
      setSaving(false);
    }
  }, [def, values]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (!saving && !loading && def) {
          void handleSave();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [def, handleSave, loading, saving]);

  if (!def) {
    return (
      <Card className="p-8 text-center">
        <p className="text-label-primary text-lg font-semibold">Global “{slug}” not found.</p>
      </Card>
    );
  }

  const fields = Object.entries(def.fields);

  return (
    <div className="space-y-6">
      <PageHeader
        title={def.label}
        description={def.description}
        actions={
          <div className="flex items-center gap-2">
            {dirty ? <Badge tone="amber">Unsaved</Badge> : null}
            <Button variant="solid" disabled={saving || loading} onClick={handleSave}>
              <SaveIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{saving ? "Saving…" : "Save"}</span>
              <Kbd className="border-white/25 bg-white/15 text-white">⌘&nbsp;S</Kbd>
            </Button>
          </div>
        }
      />

      {loading ? (
        <Card className="space-y-5 p-7">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-24 w-full" />
        </Card>
      ) : (
        <Card className="space-y-6 p-6 sm:p-7">
          {fields.map(([name, field]) => (
            <FieldRenderer
              key={name}
              name={name}
              field={field}
              value={values[name]}
              allValues={values}
              error={fieldErrors[name]}
              onChange={(next) => {
                setValues((prev) => ({ ...prev, [name]: next }));
                setDirty(true);
              }}
            />
          ))}
        </Card>
      )}
    </div>
  );
}
