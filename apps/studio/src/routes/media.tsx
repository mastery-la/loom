import {
  Badge,
  Button,
  Card,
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

export const Route = createFileRoute("/media")({
  component: MediaLibraryPage,
});

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function MediaLibraryPage() {
  const [assets, setAssets] = useState<Array<MediaAsset>>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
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
    if (!files || files.length === 0) {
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
    if (!selected) {
      return;
    }
    try {
      const res = await studioApi.updateMedia(selected.id, { alt: altDraft });
      setSelected(res.asset);
      setAssets((prev) => prev.map((a) => (a.id === res.asset.id ? res.asset : a)));
      loomToast("Alt text saved");
    } catch (error) {
      loomToast("Update failed", {
        description: error instanceof Error ? error.message : "Could not save alt text",
      });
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
        eyebrow="Cloudflare R2 + Images"
        title="Media"
        description="Originals live in R2 and resize on the fly through Cloudflare Images."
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
          <SearchIcon className="text-label-tertiary pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
          <Input
            placeholder="Search by filename or alt text…"
            className="pl-9"
            value={search}
            onValueChange={setSearch}
          />
        </div>
        <Badge tone="neutral">{assets.length} files</Badge>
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
          "flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-8 text-center transition-all",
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
            className="text-accent cursor-pointer font-medium hover:underline"
          >
            choose files
          </button>
        </p>
        <p className="text-label-secondary mt-1 text-xs">
          Up to 25 MB per file · Automatic dimensions & AVIF/WebP delivery
        </p>
      </div>

      {loading ? (
        <MediaGridSkeleton count={8} />
      ) : assets.length === 0 ? (
        <EmptyState
          icon={<ImageIcon className="h-5 w-5" />}
          title="No media yet"
          description="Upload images or documents to store them in R2 and attach them to entries."
        />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {assets.map((asset) => (
            <Card
              key={asset.id}
              onClick={() => {
                setSelected(asset);
                setAltDraft(asset.alt);
              }}
              className="group cursor-pointer overflow-hidden transition-all hover:border-black/[0.14] hover:shadow-xs"
            >
              <div className="bg-fill-subtle aspect-4/3 overflow-hidden">
                {asset.mimeType.startsWith("image/") ? (
                  <img
                    src={resolveMediaUrl(asset.url, { width: 480, fit: "cover", format: "auto" })}
                    alt={asset.alt || asset.filename}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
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
            </Card>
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
                  alt={selected.alt || selected.filename}
                  className="max-h-64 w-full object-contain"
                />
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <Badge tone="neutral">{selected.mimeType}</Badge>
              <Badge tone="neutral">{formatBytes(selected.size)}</Badge>
              {selected.width && selected.height ? (
                <Badge tone="blue">
                  {selected.width} × {selected.height}px
                </Badge>
              ) : null}
            </div>

            <Field>
              <FieldLabel>Alt Text</FieldLabel>
              <Input
                placeholder="Describe this image for screen readers and SEO"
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
              <Button variant="solid" size="sm" onClick={handleSaveAlt}>
                Save
              </Button>
            </div>
          </div>
        ) : null}
      </ModalDialog>
    </div>
  );
}
