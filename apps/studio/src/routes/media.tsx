import type { MediaAsset } from "@loom/schema";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  FieldLabel,
  Input,
  ModalDialog,
  PageHeader,
  loomToast,
} from "@loom/ui";
import { createFileRoute } from "@tanstack/react-router";
import {
  CopyIcon,
  ImageIcon,
  SearchIcon,
  Trash2Icon,
  UploadCloudIcon,
} from "lucide-react";
import * as React from "react";
import { resolveMediaUrl, studioApi } from "../lib/api.ts";

export const Route = createFileRoute("/media")({
  component: MediaLibraryPage,
});

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function MediaLibraryPage() {
  const [assets, setAssets] = React.useState<MediaAsset[]>([]);
  const [search, setSearch] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [uploading, setUploading] = React.useState(false);
  const [selected, setSelected] = React.useState<MediaAsset | null>(null);
  const [altDraft, setAltDraft] = React.useState("");
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await studioApi.listMedia(search.trim() || undefined);
      setAssets(res.assets);
    } catch {
      setAssets([]);
    } finally {
      setLoading(false);
    }
  }, [search]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        await studioApi.uploadMedia(file);
      }
      loomToast(`Uploaded ${files.length} file${files.length > 1 ? "s" : ""} to Cloudflare R2`);
      await load();
    } catch (err) {
      loomToast("Upload failed", {
        description: err instanceof Error ? err.message : "Could not upload media",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSaveAlt = async () => {
    if (!selected) return;
    try {
      const res = await studioApi.updateMedia(selected.id, { alt: altDraft });
      setSelected(res.asset);
      setAssets((prev) => prev.map((a) => (a.id === res.asset.id ? res.asset : a)));
      loomToast("Media metadata updated");
    } catch (err) {
      loomToast("Update failed", {
        description: err instanceof Error ? err.message : "Could not save alt text",
      });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await studioApi.deleteMedia(id);
      setSelected(null);
      setAssets((prev) => prev.filter((a) => a.id !== id));
      loomToast("Asset deleted from R2");
    } catch (err) {
      loomToast("Delete failed", {
        description: err instanceof Error ? err.message : "Could not delete asset",
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Cloudflare R2 + Images"
        title="Media Library"
        description="Originals live in Cloudflare R2 and transform on the fly via the Cloudflare Images binding."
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
              <UploadCloudIcon className="h-4 w-4" aria-hidden="true" />
              {uploading ? "Uploading…" : "Upload Assets"}
            </Button>
          </>
        }
      />

      {/* Dropzone + Search */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-80">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <Input
            placeholder="Search media by filename or alt text…"
            className="pl-9"
            value={search}
            onValueChange={setSearch}
          />
        </div>
        <Badge tone="neutral">{assets.length} files stored</Badge>
      </div>

      {/* Drag & Drop Zone */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void handleUploadFiles(e.dataTransfer.files);
        }}
        className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-linen-300 bg-linen-50/70 px-6 py-8 text-center transition-colors hover:border-indigo-500"
      >
        <UploadCloudIcon className="mb-2 h-6 w-6 text-indigo-600" aria-hidden="true" />
        <p className="text-sm font-medium text-ink-900">
          Drag and drop images here, or{" "}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="font-semibold text-indigo-600 underline-offset-2 hover:underline cursor-pointer"
          >
            browse your computer
          </button>
        </p>
        <p className="mt-1 text-xs text-ink-500">
          Up to 25 MB per file · Automatic dimension detection & AVIF/WebP delivery
        </p>
      </div>

      {loading ? (
        <Card className="p-10 text-center text-sm text-ink-500">Loading media library…</Card>
      ) : assets.length === 0 ? (
        <EmptyState
          icon={<ImageIcon className="h-5 w-5" />}
          title="Your media library is empty"
          description="Upload images or documents to store them in Cloudflare R2 and attach them to entries."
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
              className="group overflow-hidden transition-all hover:border-indigo-500 hover:shadow-sm cursor-pointer"
            >
              <div className="aspect-4/3 overflow-hidden bg-linen-200">
                {asset.mimeType.startsWith("image/") ? (
                  <img
                    src={resolveMediaUrl(asset.url, { width: 480, fit: "cover", format: "auto" })}
                    alt={asset.alt || asset.filename}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center font-mono text-xs text-ink-500">
                    {asset.mimeType}
                  </div>
                )}
              </div>
              <div className="space-y-1 p-3">
                <p className="truncate text-xs font-semibold text-ink-900">{asset.filename}</p>
                <p className="text-[11px] text-ink-500">
                  {formatBytes(asset.size)}
                  {asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ""}
                </p>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Asset Inspector Modal */}
      <ModalDialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title={selected?.filename ?? "Asset Details"}
        description="Inspect dimensions, update accessibility alt text, or copy an optimized Cloudflare Images URL."
      >
        {selected ? (
          <div className="space-y-5">
            {selected.mimeType.startsWith("image/") ? (
              <div className="overflow-hidden rounded-xl border border-linen-200 bg-linen-100">
                <img
                  src={resolveMediaUrl(selected.url, { width: 960, format: "auto" })}
                  alt={selected.alt || selected.filename}
                  className="max-h-64 w-full object-contain"
                />
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-600">
              <Badge tone="neutral">{selected.mimeType}</Badge>
              <Badge tone="neutral">{formatBytes(selected.size)}</Badge>
              {selected.width && selected.height ? (
                <Badge tone="indigo">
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

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-linen-200 pt-4">
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const url = resolveMediaUrl(selected.url, { width: 1200, format: "auto" });
                    void navigator.clipboard?.writeText(url);
                    loomToast("Copied optimized image URL");
                  }}
                >
                  <CopyIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy URL
                </Button>
                <ConfirmDialog
                  title={`Delete “${selected.filename}”?`}
                  description="This removes the file from Cloudflare R2 and its metadata record from D1."
                  confirmLabel="Delete asset"
                  onConfirm={() => handleDelete(selected.id)}
                  trigger={
                    <Button size="sm" variant="ghost" className="text-terracotta-600 hover:bg-terracotta-100">
                      <Trash2Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </Button>
                  }
                />
              </div>
              <Button variant="solid" size="sm" onClick={handleSaveAlt}>
                Save Alt Text
              </Button>
            </div>
          </div>
        ) : null}
      </ModalDialog>
    </div>
  );
}
