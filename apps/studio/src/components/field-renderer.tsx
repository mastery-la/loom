import { isJsonObject, isMediaReference, slugify } from "@loom/schema";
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
import {
  BoldIcon,
  CodeIcon,
  Heading2Icon,
  Heading3Icon,
  ImageIcon,
  ItalicIcon,
  Link2Icon,
  ListIcon,
  QuoteIcon,
  RefreshCwIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { useEffect, useState } from "react";

import { resolveMediaUrl, studioApi } from "../lib/api.ts";
import { MediaPickerModal } from "./media-picker-modal.tsx";

import type { AnyFieldDefinition, EntryData, FieldValue, SelectOption } from "@loom/schema";

function renderMarkdownPreview(markdown: string): string {
  return markdown
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll(
      /^### (.+)$/gm,
      '<h3 class="mt-5 mb-2 text-base font-semibold tracking-[-0.015em] text-label-primary">$1</h3>',
    )
    .replaceAll(
      /^## (.+)$/gm,
      '<h2 class="mt-6 mb-2 text-lg font-semibold tracking-[-0.02em] text-label-primary">$1</h2>',
    )
    .replaceAll(
      /^# (.+)$/gm,
      '<h1 class="mt-6 mb-3 text-xl font-semibold tracking-[-0.025em] text-label-primary">$1</h1>',
    )
    .replaceAll(
      /^> (.+)$/gm,
      '<blockquote class="my-3 border-l-2 border-black/15 pl-3.5 text-label-secondary italic">$1</blockquote>',
    )
    .replaceAll(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-label-primary">$1</strong>')
    .replaceAll(/\*(.+?)\*/g, '<em class="italic">$1</em>')
    .replaceAll(
      /`([^`]+)`/g,
      '<code class="rounded bg-black/[0.06] px-1.5 py-0.5 font-mono text-xs text-label-primary">$1</code>',
    )
    .replaceAll(/^- (.+)$/gm, '<li class="ml-5 list-disc">$1</li>')
    .replaceAll("\n\n", '</p><p class="mt-3 leading-relaxed">');
}

function countWords(text: string): { readonly words: number; readonly minutes: number } {
  const words = text.trim() === "" ? 0 : text.trim().split(/\s+/).length;
  return { words, minutes: Math.max(1, Math.ceil(words / 220)) };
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
  readonly field: AnyFieldDefinition;
  readonly value: FieldValue | undefined;
  readonly allValues: EntryData;
  readonly error?: string;
  readonly onChange: (next: FieldValue | undefined) => void;
}) {
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [relationOptions, setRelationOptions] = useState<Array<SelectOption>>([]);
  const [tagDraft, setTagDraft] = useState("");
  const [jsonText, setJsonText] = useState(() =>
    field.kind === "json" ? JSON.stringify(value ?? field.defaultValue ?? {}, null, 2) : "",
  );
  const [jsonSyntaxError, setJsonSyntaxError] = useState<string | null>(null);

  const relationCollection = field.kind === "relation" ? field.meta?.collection : undefined;

  useEffect(() => {
    if (!relationCollection) {
      return;
    }
    let active = true;
    async function loadRelations() {
      try {
        const res = await studioApi.listEntries(relationCollection ?? "", { limit: 100 });
        if (active) {
          setRelationOptions(
            res.entries.map((entry) => ({
              value: entry.id,
              label: `${entry.title} (/${entry.slug})`,
            })),
          );
        }
      } catch {
        // ignore if collection is empty
      }
    }
    void loadRelations();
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
        {error ? <p className="text-system-red text-xs font-medium">{error}</p> : null}
      </div>
    );
  }

  const stringValue = typeof value === "string" ? value : "";
  const mediaValue = isMediaReference(value) ? value : null;
  const tagList = Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];

  const appendMarkdownSnippet = (snippet: string) => {
    const separator = stringValue.length > 0 && !stringValue.endsWith("\n") ? "\n" : "";
    onChange(`${stringValue}${separator}${snippet}`);
  };

  const addTag = (raw: string) => {
    const cleaned = raw.trim().toLowerCase();
    if (!cleaned || tagList.includes(cleaned)) {
      setTagDraft("");
      return;
    }
    onChange([...tagList, cleaned]);
    setTagDraft("");
  };

  const isRequired = field.required === true || (field.kind === "slug" && field.required !== false);
  const stats = field.kind === "richText" ? countWords(stringValue) : null;

  return (
    <Field name={name} invalid={Boolean(error || jsonSyntaxError)}>
      <div className="flex items-center justify-between gap-2">
        <FieldLabel required={isRequired}>{field.label}</FieldLabel>
        {stats ? (
          <span className="text-label-tertiary text-[11px] tabular-nums">
            {stats.words} words · {stats.minutes} min read
          </span>
        ) : null}
      </div>

      {field.kind === "text" ? (
        <Input
          name={name}
          autoComplete="off"
          placeholder={field.placeholder}
          value={stringValue}
          onValueChange={(next) => onChange(next)}
        />
      ) : null}

      {field.kind === "slug" ? (
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <span
              aria-hidden="true"
              className="text-label-tertiary pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-xs"
            >
              /
            </span>
            <Input
              name={name}
              autoComplete="off"
              spellCheck={false}
              className="pl-6.5 font-mono text-xs"
              placeholder={field.placeholder}
              value={stringValue}
              onValueChange={(next) => onChange(next)}
            />
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="h-9.5 shrink-0"
            onClick={() => {
              const sourceKey = field.meta?.from ?? "title";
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
          name={name}
          rows={field.meta?.rows ?? 3}
          placeholder={field.placeholder}
          value={stringValue}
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
              label: "Write",
              content: (
                <div className="focus-within:border-accent focus-within:ring-accent/18 overflow-hidden rounded-[10px] border border-black/[0.12] bg-white transition-[border-color,box-shadow] duration-150 focus-within:ring-[3.5px]">
                  <div
                    role="toolbar"
                    aria-label="Markdown formatting"
                    className="bg-surface-subtle flex flex-wrap items-center gap-0.5 border-b border-black/[0.06] px-2 py-1.5"
                  >
                    {[
                      {
                        label: "Heading 2",
                        icon: <Heading2Icon className="h-3.5 w-3.5" aria-hidden="true" />,
                        snippet: "## Section heading\n",
                      },
                      {
                        label: "Heading 3",
                        icon: <Heading3Icon className="h-3.5 w-3.5" aria-hidden="true" />,
                        snippet: "### Subheading\n",
                      },
                      {
                        label: "Bold",
                        icon: <BoldIcon className="h-3.5 w-3.5" aria-hidden="true" />,
                        snippet: "**bold text**",
                      },
                      {
                        label: "Italic",
                        icon: <ItalicIcon className="h-3.5 w-3.5" aria-hidden="true" />,
                        snippet: "*emphasized text*",
                      },
                      {
                        label: "Inline code",
                        icon: <CodeIcon className="h-3.5 w-3.5" aria-hidden="true" />,
                        snippet: "`code`",
                      },
                      {
                        label: "Bullet list",
                        icon: <ListIcon className="h-3.5 w-3.5" aria-hidden="true" />,
                        snippet: "- List item\n",
                      },
                      {
                        label: "Pull quote",
                        icon: <QuoteIcon className="h-3.5 w-3.5" aria-hidden="true" />,
                        snippet: "> Pull quote\n",
                      },
                      {
                        label: "Link",
                        icon: <Link2Icon className="h-3.5 w-3.5" aria-hidden="true" />,
                        snippet: "[link label](https://example.com)",
                      },
                    ].map((tool) => (
                      <button
                        key={tool.label}
                        type="button"
                        title={tool.label}
                        aria-label={tool.label}
                        onClick={() => appendMarkdownSnippet(tool.snippet)}
                        className="text-label-secondary hover:text-label-primary focus-visible:outline-accent cursor-pointer rounded-md p-1.5 transition-[background-color,color,transform] duration-150 hover:bg-black/[0.06] focus-visible:outline-2 focus-visible:outline-offset-1 active:scale-[0.94] motion-reduce:active:scale-100"
                      >
                        {tool.icon}
                      </button>
                    ))}
                  </div>
                  <Textarea
                    name={name}
                    rows={14}
                    className="rounded-none border-0 font-mono text-[13px] leading-6 shadow-none focus:ring-0"
                    placeholder={field.placeholder}
                    value={stringValue}
                    onValueChange={(next) => onChange(next)}
                  />
                </div>
              ),
            },
            {
              value: "preview",
              label: "Preview",
              content: (
                <div
                  className="bg-surface-subtle text-label-primary min-h-60 rounded-[10px] border border-black/[0.08] p-6 text-sm"
                  dangerouslySetInnerHTML={{
                    __html:
                      stringValue.trim() !== ""
                        ? `<p class="leading-relaxed">${renderMarkdownPreview(stringValue)}</p>`
                        : '<p class="text-label-tertiary italic">Nothing written yet…</p>',
                  }}
                />
              ),
            },
          ]}
        />
      ) : null}

      {field.kind === "number" ? (
        <Input
          name={name}
          type="number"
          inputMode="numeric"
          autoComplete="off"
          placeholder={field.placeholder}
          value={typeof value === "number" ? String(value) : ""}
          onValueChange={(next) => onChange(next === "" ? null : Number(next))}
        />
      ) : null}

      {field.kind === "date" ? (
        <Input
          name={name}
          type="date"
          value={stringValue.slice(0, 10)}
          onValueChange={(next) => onChange(next)}
        />
      ) : null}

      {field.kind === "select" ? (
        <SelectField
          aria-label={field.label}
          placeholder={field.placeholder ?? `Select ${field.label.toLowerCase()}`}
          options={field.meta?.options ?? []}
          value={stringValue || null}
          onValueChange={(next) => onChange(next)}
        />
      ) : null}

      {field.kind === "relation" ? (
        <SelectField
          aria-label={field.label}
          placeholder={`Link ${relationCollection ?? "entry"}`}
          options={relationOptions}
          value={stringValue || null}
          onValueChange={(next) => onChange(next)}
        />
      ) : null}

      {field.kind === "tags" ? (
        <div className="space-y-2">
          <Input
            name={name}
            autoComplete="off"
            placeholder={field.placeholder ?? "Type a tag and press Enter…"}
            value={tagDraft}
            onValueChange={(next) => {
              if (next.endsWith(",")) {
                addTag(next.slice(0, -1));
              } else {
                setTagDraft(next);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addTag(tagDraft);
              }
            }}
          />
          {tagList.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {tagList.map((tag) => (
                <span
                  key={tag}
                  className="text-label-primary inline-flex items-center gap-1 rounded-full bg-black/[0.06] px-2.5 py-0.5 text-xs font-medium"
                >
                  <span>#{tag}</span>
                  <button
                    type="button"
                    aria-label={`Remove tag ${tag}`}
                    onClick={() => onChange(tagList.filter((t) => t !== tag))}
                    className="text-label-tertiary hover:text-label-primary focus-visible:outline-accent cursor-pointer rounded-full p-0.5 focus-visible:outline-2"
                  >
                    <XIcon className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {field.kind === "json" ? (
        <Textarea
          name={name}
          rows={8}
          spellCheck={false}
          className="font-mono text-xs leading-relaxed"
          value={jsonText}
          onValueChange={(next) => {
            setJsonText(next);
            try {
              const parsed: unknown = JSON.parse(next);
              if (isJsonObject(parsed)) {
                setJsonSyntaxError(null);
                onChange(parsed);
              } else {
                setJsonSyntaxError("Must be a JSON object.");
              }
            } catch {
              setJsonSyntaxError("Invalid JSON syntax.");
            }
          }}
        />
      ) : null}

      {field.kind === "media" ? (
        <>
          {mediaValue ? (
            <div className="bg-surface-subtle flex items-center gap-4 rounded-xl border border-black/[0.07] p-3">
              <img
                src={resolveMediaUrl(mediaValue.url, {
                  width: 240,
                  fit: "cover",
                  format: "auto",
                })}
                width={96}
                height={72}
                loading="lazy"
                alt={mediaValue.alt ?? ""}
                className="h-18 w-24 rounded-lg object-cover ring-1 ring-black/[0.06]"
              />
              <div className="min-w-0 flex-1">
                <p className="text-label-primary truncate text-[13px] font-medium">
                  {mediaValue.alt || mediaValue.id}
                </p>
                <p className="text-label-secondary truncate font-mono text-[11px]">
                  {mediaValue.url}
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
              className="bg-surface-subtle text-label-secondary hover:border-accent hover:text-accent focus-visible:outline-accent flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-black/[0.16] px-4 py-7 text-[13px] font-medium transition-[border-color,color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.99] motion-reduce:active:scale-100"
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
      {error || jsonSyntaxError ? <FieldError>{error ?? jsonSyntaxError}</FieldError> : null}
    </Field>
  );
}
