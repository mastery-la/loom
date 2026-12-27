import { Button, Input, MediaGridSkeleton, ModalDialog, loomToast } from "@loom/ui";
import { ImageIcon, SearchIcon, UploadCloudIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { resolveMediaUrl, studioApi } from "../lib/api.ts";

import type { MediaAsset, MediaReference } from "@loom/schema";

export function MediaPickerModal({
  open,
  onOpenChange,
  onSelect,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSelect: (asset: MediaReference) => void;
}) {
  const [assets, setAssets] = useState<Array<MediaAsset>>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    let cancelled = false;
    async function fetchMedia() {
      setLoading(true);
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
    void fetchMedia();
    return () => {
      cancelled = true;
    };
  }, [open, search]);

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const res = await studioApi.uploadMedia(file);
      loomToast("Uploaded to R2", { description: res.asset.filename });
      onSelect({
        id: res.asset.id,
        url: res.asset.url,
        alt: res.asset.alt || res.asset.filename,
        width: res.asset.width,
        height: res.asset.height,
        mimeType: res.asset.mimeType,
      });
      onOpenChange(false);
    } catch (error) {
      loomToast("Upload failed", {
        description: error instanceof Error ? error.message : "Could not upload file",
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Choose Media Asset"
      description="Select an asset from Cloudflare R2 or drop a new image to upload."
      className="w-[min(94vw,46rem)]"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <SearchIcon className="text-ink-400 pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
          <Input
            placeholder="Search by filename or alt text…"
            className="pl-9"
            value={search}
            onValueChange={setSearch}
          />
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              void handleUpload(file);
            }
            e.target.value = "";
          }}
        />
        <Button variant="solid" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
          <UploadCloudIcon className="h-4 w-4" aria-hidden="true" />
          {uploading ? "Uploading…" : "Upload New"}
        </Button>
      </div>

      {loading ? (
        <MediaGridSkeleton count={6} />
      ) : assets.length === 0 ? (
        <div className="border-linen-300 bg-linen-50 flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center">
          <ImageIcon className="text-ink-400 mb-2 h-8 w-8" />
          <p className="text-ink-700 text-sm font-medium">No media assets yet</p>
          <p className="text-ink-500 mt-1 text-xs">Upload an image above to store it in R2.</p>
        </div>
      ) : (
        <div className="grid max-h-96 grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3">
          {assets.map((asset) => (
            <button
              key={asset.id}
              type="button"
              onClick={() => {
                onSelect({
                  id: asset.id,
                  url: asset.url,
                  alt: asset.alt || asset.filename,
                  width: asset.width,
                  height: asset.height,
                  mimeType: asset.mimeType,
                });
                onOpenChange(false);
              }}
              className="group border-linen-200 bg-linen-50 cursor-pointer overflow-hidden rounded-xl border text-left transition-all hover:border-indigo-500 hover:shadow-sm"
            >
              <div className="bg-linen-200 aspect-4/3 overflow-hidden">
                {asset.mimeType.startsWith("image/") ? (
                  <img
                    src={resolveMediaUrl(asset.url, { width: 400, fit: "cover", format: "auto" })}
                    alt={asset.alt || asset.filename}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="text-ink-500 flex h-full items-center justify-center font-mono text-xs">
                    {asset.mimeType}
                  </div>
                )}
              </div>
              <div className="p-2.5">
                <p className="text-ink-900 truncate text-xs font-medium">{asset.filename}</p>
                {asset.width && asset.height ? (
                  <p className="text-ink-500 text-[11px]">
                    {asset.width} × {asset.height}
                  </p>
                ) : null}
              </div>
            </button>
          ))}
        </div>
      )}
    </ModalDialog>
  );
}
