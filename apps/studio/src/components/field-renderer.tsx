import {
  slugify,
  type CollectionEntry,
  type FieldDefinition,
  type MediaReference,
  type SelectOption,
} from "@loom/schema";
import {
  Button,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  LoomTabs,
  SelectField,
  SwitchControl,
  Textarea,
} from "@loom/ui";
import { ImageIcon, RefreshCwIcon, Trash2Icon } from "lucide-react";
import * as React from "react";
import { resolveMediaUrl, studioApi } from "../lib/api.ts";
import { MediaPickerModal } from "./media-picker-modal.tsx";

function renderMarkdownPreview(markdown: string): string {
  // Lightweight, clean preview renderer for editorial markdown
  return markdown
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/^### (.+)$/gm, '<h3 class="mt-5 mb-2 font-serif text-lg font-semibold text-ink-950">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="mt-6 mb-2 font-serif text-xl font-semibold text-ink-950">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="mt-6 mb-3 font-serif text-2xl font-semibold text-ink-950">$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-ink-950">$1</strong>')
    .replace(/`([^`]+)`/g, '<code class="rounded bg-linen-200 px-1.5 py-0.5 font-mono text-xs text-indigo-700">$1</code>')
    .replace(/^- (.+)$/gm, '<li class="ml-5 list-disc">$1</li>')
    .replace(/\n\n/g, '</p><p class="mt-3 leading-relaxed">');
}

export function FieldRenderer({
  name,
  field,
  value,
  allValues,
  error,
  onChange,
}: {
  readonly name: string;
  readonly field: FieldDefinition;
  readonly value: unknown;
  readonly allValues: Record<string, unknown>;
  readonly error?: string;
  readonly onChange: (next: unknown) => void;
}) {
  const [mediaPickerOpen, setMediaPickerOpen] = React.useState(false);
  const [relationOptions, setRelationOptions] = React.useState<SelectOption[]>([]);
  const [jsonText, setJsonText] = React.useState(() =>
    field.kind === "json"
      ? JSON.stringify(value ?? field.defaultValue ?? {}, null, 2)
      : "",
  );

  const relationCollection =
    field.kind === "relation" ? (field.meta?.collection as string | undefined) : undefined;

  React.useEffect(() => {
    if (!relationCollection) return;
    let active = true;
    void studioApi
      .listEntries(relationCollection, { limit: 100 })
      .then((res) => {
        if (!active) return;
        setRelationOptions(
          res.entries.map((entry: CollectionEntry) => ({
            value: entry.id,
            label: `${entry.title} (/${entry.slug})`,
          })),
        );
      })
      .catch(() => {
        // ignore if empty or unavailable
      });
    return () => {
      active = false;
    };
  }, [relationCollection]);

  if (field.kind === "boolean") {
    return (
      <div className="space-y-1">
        <SwitchControl
          label={field.label}
          description={field.description}
          checked={Boolean(value)}
          onCheckedChange={(next) => onChange(next)}
        />
        {error ? <p className="text-xs font-medium text-terracotta-600">{error}</p> : null}
      </div>
    );
  }

  return (
    <Field name={name} invalid={Boolean(error)}>
      <FieldLabel required={field.required}>{field.label}</FieldLabel>

      {field.kind === "text" ? (
        <Input
          placeholder={field.placeholder}
          value={typeof value === "string" ? value : ""}
          onValueChange={(next) => onChange(next)}
        />
      ) : null}

      {field.kind === "slug" ? (
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-mono text-xs text-ink-400">
              /
            </span>
            <Input
              className="pl-7 font-mono text-xs"
              placeholder={field.placeholder}
              value={typeof value === "string" ? value : ""}
              onValueChange={(next) => onChange(next)}
            />
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="h-10 shrink-0"
            onClick={() => {
              const sourceKey = (field.meta?.from as string | undefined) ?? "title";
              const sourceVal = allValues[sourceKey];
              if (typeof sourceVal === "string" && sourceVal.trim() !== "") {
                onChange(slugify(sourceVal));
              }
            }}
          >
            <RefreshCwIcon className="h-3.5 w-3.5" aria-hidden="true" />
            Generate
          </Button>
        </div>
      ) : null}

      {field.kind === "textarea" ? (
        <Textarea
          rows={typeof field.meta?.rows === "number" ? field.meta.rows : 3}
          placeholder={field.placeholder}
          value={typeof value === "string" ? value : ""}
          onValueChange={(next) => onChange(next)}
        />
      ) : null}

      {field.kind === "richText" ? (
        <LoomTabs
          ariaLabel={`${field.label} editor mode`}
          defaultValue="write"
          items={[
            {
              value: "write",
              label: "Write (Markdown)",
              content: (
                <Textarea
                  rows={14}
                  className="font-mono text-[13px] leading-6"
                  placeholder={field.placeholder}
                  value={typeof value === "string" ? value : ""}
                  onValueChange={(next) => onChange(next)}
                />
              ),
            },
            {
              value: "preview",
              label: "Editorial Preview",
              content: (
                <div
                  className="min-h-60 rounded-xl border border-linen-200 bg-linen-50/70 p-5 text-sm text-ink-800"
                  dangerouslySetInnerHTML={{
                    __html:
                      typeof value === "string" && value.trim() !== ""
                        ? `<p class="leading-relaxed">${renderMarkdownPreview(value)}</p>`
                        : '<p class="text-ink-400 italic">Nothing written yet…</p>',
                  }}
                />
              ),
            },
          ]}
        />
      ) : null}

      {field.kind === "number" ? (
        <Input
          type="number"
          placeholder={field.placeholder}
          value={value !== null && value !== undefined ? String(value) : ""}
          onValueChange={(next) => onChange(next === "" ? null : Number(next))}
        />
      ) : null}

      {field.kind === "date" ? (
        <Input
          type="date"
          value={typeof value === "string" ? value.slice(0, 10) : ""}
          onValueChange={(next) => onChange(next)}
        />
      ) : null}

      {field.kind === "select" ? (
        <SelectField
          aria-label={field.label}
          placeholder={field.placeholder ?? `Select ${field.label.toLowerCase()}`}
          options={(field.meta?.options as SelectOption[] | undefined) ?? []}
          value={typeof value === "string" ? value : null}
          onValueChange={(next) => onChange(next)}
        />
      ) : null}

      {field.kind === "relation" ? (
        <SelectField
          aria-label={field.label}
          placeholder={`Link ${relationCollection ?? "entry"}`}
          options={relationOptions}
          value={typeof value === "string" ? value : null}
          onValueChange={(next) => onChange(next)}
        />
      ) : null}

      {field.kind === "tags" ? (
        <Input
          placeholder={field.placeholder ?? "tag-one, tag-two"}
          value={Array.isArray(value) ? value.join(", ") : typeof value === "string" ? value : ""}
          onValueChange={(next) =>
            onChange(
              next
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean),
            )
          }
        />
      ) : null}

      {field.kind === "json" ? (
        <Textarea
          rows={8}
          className="font-mono text-xs leading-relaxed"
          value={jsonText}
          onValueChange={(next) => {
            setJsonText(next);
            try {
              onChange(JSON.parse(next));
            } catch {
              // keep raw string so validation can highlight if saved while invalid
              onChange(next);
            }
          }}
        />
      ) : null}

      {field.kind === "media" ? (
        <>
          {value && typeof value === "object" && "url" in value ? (
            <div className="flex items-center gap-4 rounded-xl border border-linen-200 bg-linen-50/70 p-3">
              <img
                src={resolveMediaUrl((value as MediaReference).url, {
                  width: 240,
                  fit: "cover",
                  format: "auto",
                })}
                alt={(value as MediaReference).alt ?? ""}
                className="h-18 w-24 rounded-lg object-cover ring-1 ring-linen-200"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink-900">
                  {(value as MediaReference).alt || (value as MediaReference).id}
                </p>
                <p className="truncate font-mono text-xs text-ink-500">
                  {(value as MediaReference).url}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setMediaPickerOpen(true)}>
                    Replace
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => onChange(null)}>
                    <Trash2Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setMediaPickerOpen(true)}
              className="flex items-center justify-center gap-2.5 rounded-xl border border-dashed border-linen-300 bg-linen-50/60 px-4 py-7 text-sm font-medium text-ink-600 transition-colors hover:border-indigo-500 hover:bg-indigo-50/40 hover:text-indigo-700 cursor-pointer"
            >
              <ImageIcon className="h-4 w-4" aria-hidden="true" />
              <span>Choose or upload image</span>
            </button>
          )}
          <MediaPickerModal
            open={mediaPickerOpen}
            onOpenChange={setMediaPickerOpen}
            onSelect={(asset) => onChange(asset)}
          />
        </>
      ) : null}

      {field.description ? <FieldDescription>{field.description}</FieldDescription> : null}
      {error ? <FieldError>{error}</FieldError> : null}
    </Field>
  );
}
