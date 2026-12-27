import { loomConfig, type FieldDefinition, type GlobalDefinition } from "@loom/schema";
import { Button, Card, PageHeader, loomToast } from "@loom/ui";
import { createFileRoute } from "@tanstack/react-router";
import { SaveIcon } from "lucide-react";
import * as React from "react";
import { FieldRenderer } from "../components/field-renderer.tsx";
import { StudioApiError, studioApi } from "../lib/api.ts";

export const Route = createFileRoute("/globals/$slug")({
  component: GlobalEditorPage,
});

function GlobalEditorPage() {
  const { slug } = Route.useParams();
  const def = (loomConfig.globals as unknown as Record<string, GlobalDefinition>)[slug];

  const [values, setValues] = React.useState<Record<string, unknown>>({});
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    setLoading(true);
    void studioApi
      .getGlobal(slug)
      .then((res) => {
        if (active) setValues({ ...res.global.data });
      })
      .catch(() => {
        if (active) setValues({});
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (!def) {
    return (
      <Card className="p-8 text-center">
        <p className="font-serif text-xl text-ink-950">Global “{slug}” not found.</p>
      </Card>
    );
  }

  const handleSave = async () => {
    setSaving(true);
    setFieldErrors({});
    try {
      const res = await studioApi.saveGlobal(def.slug, values);
      setValues({ ...res.global.data });
      loomToast(`${def.label} saved`);
    } catch (err) {
      if (err instanceof StudioApiError && err.fields) {
        setFieldErrors(err.fields);
      }
      loomToast("Could not save global", {
        description: err instanceof Error ? err.message : "Validation failed",
      });
    } finally {
      setSaving(false);
    }
  };

  const fields = Object.entries(def.fields) as [string, FieldDefinition][];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Site Global"
        title={def.label}
        description={def.description}
        actions={
          <Button variant="solid" disabled={saving || loading} onClick={handleSave}>
            <SaveIcon className="h-4 w-4" aria-hidden="true" />
            {saving ? "Saving…" : "Save Changes"}
          </Button>
        }
      />

      {loading ? (
        <Card className="p-10 text-center text-sm text-ink-500">Loading {def.label}…</Card>
      ) : (
        <Card className="space-y-6 p-6 sm:p-8">
          {fields.map(([name, field]) => (
            <FieldRenderer
              key={name}
              name={name}
              field={field}
              value={values[name]}
              allValues={values}
              error={fieldErrors[name]}
              onChange={(next) => setValues((prev) => ({ ...prev, [name]: next }))}
            />
          ))}
        </Card>
      )}
    </div>
  );
}
