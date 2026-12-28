import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  FieldLabel,
  Input,
  MediaGridSkeleton,
  ModalDialog,
  PageHeader,
  cn,
  loomToast,
} from "@loom/ui";
import { createFileRoute } from "@tanstack/react-router";
import { CopyIcon, ImageIcon, SearchIcon, Trash2Icon, UploadCloudIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { resolveMediaUrl, studioApi } from "../lib/api.ts";

import type { MediaAsset } from "@loom/schema";

interface MediaSearchParams {
  readonly q?: string;
}

export const Route = createFileRoute("/media")({
  validateSearch: (search): MediaSearchParams => {
    const q = typeof search["q"] === "string" && search["q"] !== "" ? search["q"] : undefined;
    return q ? { q } : {};
  },
  component: MediaLibraryPage,
});

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes}\u00A0B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)}\u00A0KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)}\u00A0MB`;
}

function MediaLibraryPage() {
  const searchParams = Route.useSearch();
  const search = searchParams.q ?? "";
  const navigate = Route.useNavigate();

  const [assets, setAssets] = useState<Array<MediaAsset>>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [savingAlt, setSavingAlt] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [selected, setSelected] = useState<MediaAsset | null>(null);
  const [altDraft, setAltDraft] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await studioApi.listMedia(search.trim() || undefined);
        if (!cancelled) {
          setAssets(res.assets);
        }
      } catch {
        if (!cancelled) {
          setAssets([]);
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
  }, [search, reloadTick]);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || uploading) {
      return;
    }
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        await studioApi.uploadMedia(file);
      }
      loomToast(`Uploaded ${files.length} file${files.length > 1 ? "s" : ""}`);
      setReloadTick((n) => n + 1);
    } catch (error) {
      loomToast("Upload failed", {
        description: error instanceof Error ? error.message : "Could not upload media",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSaveAlt = async () => {
    if (!selected || savingAlt) {
      return;
    }
    setSavingAlt(true);
    try {
      const res = await studioApi.updateMedia(selected.id, { alt: altDraft });
      setSelected(res.asset);
      setAssets((prev) => prev.map((a) => (a.id === res.asset.id ? res.asset : a)));
      loomToast("Alt text saved");
    } catch (error) {
      loomToast("Update failed", {
        description: error instanceof Error ? error.message : "Could not save alt text",
      });
    } finally {
      setSavingAlt(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await studioApi.deleteMedia(id);
      setSelected(null);
      setAssets((prev) => prev.filter((a) => a.id !== id));
      loomToast("Asset deleted");
    } catch (error) {
      loomToast("Delete failed", {
        description: error instanceof Error ? error.message : "Could not delete asset",
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Media"
        description="Originals live in Cloudflare R2 and resize on the fly through Cloudflare Images."
        actions={
          <>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,application/pdf"
              className="hidden"
              onChange={(e) => {
                void handleUploadFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <Button
              variant="solid"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              <UploadCloudIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {uploading ? "Uploading…" : "Upload"}
            </Button>
          </>
        }
      />

      {/* Search + Count */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-72">
          <SearchIcon
            aria-hidden="true"
            className="text-label-tertiary pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
          />
          <Input
            name="mediaSearch"
            aria-label="Search media assets"
            autoComplete="off"
            placeholder="Search by filename or alt text…"
            className="pl-9"
            value={search}
            onValueChange={(next) => {
              void navigate({
                search: next ? { q: next } : {},
                replace: true,
              });
            }}
          />
        </div>
        <Badge tone="neutral" className="tabular-nums">
          {assets.length} {assets.length === 1 ? "file" : "files"}
        </Badge>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          void handleUploadFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-8 text-center transition-[border-color,background-color,box-shadow] duration-150",
          dragActive
            ? "border-accent bg-accent-soft/60 ring-accent/10 ring-4"
            : "hover:border-accent border-black/[0.14] bg-white",
        )}
      >
        <div className="bg-fill-subtle text-label-secondary mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl">
          <UploadCloudIcon className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-label-primary text-[13.5px] font-medium">
          Drop images here, or{" "}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="text-accent focus-visible:outline-accent cursor-pointer rounded-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            choose files
          </button>
        </p>
        <p className="text-label-secondary mt-1 text-xs">
          Up to 25&nbsp;MB per file · Automatic dimensions &amp; AVIF/WebP delivery
        </p>
      </div>

      {loading ? (
        <MediaGridSkeleton count={8} />
      ) : assets.length === 0 ? (
        <EmptyState
          icon={<ImageIcon className="h-5 w-5" aria-hidden="true" />}
          title="No media yet"
          description="Upload images or documents to store them in R2 and attach them to entries."
        />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {assets.map((asset) => (
            <button
              key={asset.id}
              type="button"
              onClick={() => {
                setSelected(asset);
                setAltDraft(asset.alt);
              }}
              className="group focus-visible:outline-accent cursor-pointer overflow-hidden rounded-2xl border border-black/[0.06] bg-white text-left shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-[border-color,box-shadow,transform] duration-150 ease-[var(--ease-out)] hover:border-black/[0.14] hover:shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.985] motion-reduce:active:scale-100"
            >
              <div className="bg-fill-subtle aspect-4/3 overflow-hidden">
                {asset.mimeType.startsWith("image/") ? (
                  <img
                    src={resolveMediaUrl(asset.url, { width: 480, fit: "cover", format: "auto" })}
                    width={asset.width ?? 480}
                    height={asset.height ?? 360}
                    loading="lazy"
                    alt={asset.alt || asset.filename}
                    className="loom-media-thumb h-full w-full object-cover"
                  />
                ) : (
                  <div className="text-label-secondary flex h-full items-center justify-center font-mono text-xs">
                    {asset.mimeType}
                  </div>
                )}
              </div>
              <div className="space-y-0.5 p-3">
                <p className="text-label-primary truncate text-xs font-medium">{asset.filename}</p>
                <p className="text-label-secondary text-[11px] tabular-nums">
                  {formatBytes(asset.size)}
                  {asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ""}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Asset Inspector */}
      <ModalDialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null);
          }
        }}
        title={selected?.filename ?? "Asset Details"}
        description="Inspect dimensions, update alt text, or copy an optimized image URL."
      >
        {selected ? (
          <div className="space-y-5">
            {selected.mimeType.startsWith("image/") ? (
              <div className="bg-fill-subtle overflow-hidden rounded-xl border border-black/[0.06]">
                <img
                  src={resolveMediaUrl(selected.url, { width: 960, format: "auto" })}
                  width={selected.width ?? 960}
                  height={selected.height ?? 640}
                  alt={selected.alt || selected.filename}
                  className="max-h-64 w-full object-contain"
                />
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <Badge tone="neutral">{selected.mimeType}</Badge>
              <Badge tone="neutral">{formatBytes(selected.size)}</Badge>
              {selected.width && selected.height ? (
                <Badge tone="blue" className="tabular-nums">
                  {selected.width} × {selected.height}&nbsp;px
                </Badge>
              ) : null}
            </div>

            <Field name="assetAltText">
              <FieldLabel>Alt Text</FieldLabel>
              <Input
                name="assetAltText"
                autoComplete="off"
                placeholder="Describe this image for screen readers and SEO…"
                value={altDraft}
                onValueChange={setAltDraft}
              />
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] pt-4">
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const url = resolveMediaUrl(selected.url, { width: 1200, format: "auto" });
                    void navigator.clipboard?.writeText(url);
                    loomToast("Copied image URL");
                  }}
                >
                  <CopyIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy URL
                </Button>
                <ConfirmDialog
                  title={`Delete “${selected.filename}”?`}
                  description="This removes the file from Cloudflare R2 and its metadata record from D1."
                  confirmLabel="Delete"
                  onConfirm={() => handleDelete(selected.id)}
                  trigger={
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-system-red hover:bg-system-red-soft hover:text-system-red"
                    >
                      <Trash2Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </Button>
                  }
                />
              </div>
              <Button variant="solid" size="sm" disabled={savingAlt} onClick={handleSaveAlt}>
                {savingAlt ? "Saving…" : "Save Alt Text"}
              </Button>
            </div>
          </div>
        ) : null}
      </ModalDialog>
    </div>
  );
}
