import type { MediaAsset, MediaReference } from "@loom/schema";
import { Button, Input, ModalDialog, loomToast } from "@loom/ui";
import { ImageIcon, SearchIcon, UploadCloudIcon } from "lucide-react";
import * as React from "react";
import { resolveMediaUrl, studioApi } from "../lib/api.ts";

export function MediaPickerModal({
  open,
  onOpenChange,
  onSelect,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSelect: (asset: MediaReference) => void;
}) {
  const [assets, setAssets] = React.useState<MediaAsset[]>([]);
  const [search, setSearch] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const loadAssets = React.useCallback(async (query?: string) => {
    setLoading(true);
    try {
      const res = await studioApi.listMedia(query);
      setAssets(res.assets);
    } catch {
      // handled silently
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (open) {
      void loadAssets(search);
    }
  }, [open, search, loadAssets]);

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
    } catch (err) {
      loomToast("Upload failed", {
        description: err instanceof Error ? err.message : "Could not upload file",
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
      description="Select an asset from Cloudflare R2 or upload a new image."
      className="w-[min(94vw,46rem)]"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-400" />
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
            if (file) void handleUpload(file);
            e.target.value = "";
          }}
        />
        <Button
          variant="solid"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
        >
          <UploadCloudIcon className="h-4 w-4" aria-hidden="true" />
          {uploading ? "Uploading…" : "Upload New"}
        </Button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-ink-500">Loading media library…</div>
      ) : assets.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-linen-300 bg-linen-50 py-12 text-center">
          <ImageIcon className="mb-2 h-8 w-8 text-ink-400" />
          <p className="text-sm font-medium text-ink-700">No media assets yet</p>
          <p className="mt-1 text-xs text-ink-500">Upload an image above to store it in R2.</p>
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
              className="group overflow-hidden rounded-xl border border-linen-200 bg-linen-50 text-left transition-all hover:border-indigo-500 hover:shadow-sm cursor-pointer"
            >
              <div className="aspect-4/3 overflow-hidden bg-linen-200">
                {asset.mimeType.startsWith("image/") ? (
                  <img
                    src={resolveMediaUrl(asset.url, { width: 400, fit: "cover", format: "auto" })}
                    alt={asset.alt || asset.filename}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs font-mono text-ink-500">
                    {asset.mimeType}
                  </div>
                )}
              </div>
              <div className="p-2.5">
                <p className="truncate text-xs font-medium text-ink-900">{asset.filename}</p>
                {asset.width && asset.height ? (
                  <p className="text-[11px] text-ink-500">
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
