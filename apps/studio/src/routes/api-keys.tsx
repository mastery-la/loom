import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  FieldLabel,
  Input,
  ListRowSkeleton,
  ModalDialog,
  PageHeader,
  SwitchControl,
  loomToast,
} from "@loom/ui";
import { createFileRoute } from "@tanstack/react-router";
import { CopyIcon, KeyRoundIcon, PlusIcon, ShieldOffIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { studioApi } from "../lib/api.ts";
import { getApiUrl } from "../lib/env.ts";

import type { ApiKeySummary } from "@loom/schema";
import type { FormEvent } from "react";

export const Route = createFileRoute("/api-keys")({
  component: ApiKeysPage,
});

const keyDateFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

function ApiKeysPage() {
  const [keys, setKeys] = useState<Array<ApiKeySummary>>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [allowDrafts, setAllowDrafts] = useState(true);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await studioApi.listApiKeys();
        if (!cancelled) {
          setKeys(res.keys);
        }
      } catch {
        if (!cancelled) {
          setKeys([]);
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
  }, [reloadTick]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || creating) {
      return;
    }
    setCreating(true);
    try {
      const scopes = allowDrafts ? ["read:published", "read:drafts"] : ["read:published"];
      const res = await studioApi.createApiKey({ name: name.trim(), scopes });
      setCreatedSecret(res.secret);
      setName("");
      setReloadTick((n) => n + 1);
      loomToast("API key created");
    } catch (error) {
      loomToast("Could not create API key", {
        description: error instanceof Error ? error.message : "Unexpected error",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id: string) => {
    try {
      await studioApi.revokeApiKey(id);
      setReloadTick((n) => n + 1);
      loomToast("API key revoked");
    } catch (error) {
      loomToast("Revoke failed", {
        description: error instanceof Error ? error.message : "Unexpected error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="API Keys"
        description="Published content is publicly readable. Create scoped Bearer keys for draft previews."
        actions={
          <Button
            variant="solid"
            onClick={() => {
              setCreatedSecret(null);
              setCreateOpen(true);
            }}
          >
            <PlusIcon className="h-3.5 w-3.5" aria-hidden="true" />
            New API Key
          </Button>
        }
      />

      {/* Quickstart Snippet */}
      <Card className="bg-label-primary space-y-3 border-transparent p-5 text-white">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-white/60">Typed Client (@loom/client)</p>
          <Button
            size="sm"
            variant="ghost"
            className="text-white/75 hover:bg-white/10 hover:text-white"
            onClick={() => {
              void navigator.clipboard?.writeText(
                `import { createLoomClient } from "@loom/client";\nimport type { AppLoomConfig } from "@loom/schema";\n\nexport const loom = createLoomClient<AppLoomConfig>({\n  baseUrl: "${getApiUrl()}",\n});`,
              );
              loomToast("Copied snippet");
            }}
          >
            <CopyIcon className="h-3.5 w-3.5" aria-hidden="true" />
            Copy
          </Button>
        </div>
        <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-white/90">
          {`import { createLoomClient } from "@loom/client";
import type { AppLoomConfig } from "@loom/schema";

export const loom = createLoomClient<AppLoomConfig>({
  baseUrl: "${getApiUrl()}",
  apiKey: process.env.LOOM_PREVIEW_API_KEY, // optional, required for ?preview=true
});

const { entries: posts } = await loom.collection("posts").list();`}
        </pre>
      </Card>

      {loading ? (
        <Card className="overflow-hidden">
          <ListRowSkeleton rows={3} />
        </Card>
      ) : keys.length === 0 ? (
        <EmptyState
          icon={<KeyRoundIcon className="h-5 w-5" aria-hidden="true" />}
          title="No API keys yet"
          description="Create a preview key to fetch unpublished drafts from your website app."
          action={
            <Button variant="solid" onClick={() => setCreateOpen(true)}>
              <PlusIcon className="h-3.5 w-3.5" aria-hidden="true" />
              New API Key
            </Button>
          }
        />
      ) : (
        <Card className="divide-y divide-black/[0.06] overflow-hidden">
          {keys.map((key) => (
            <div
              key={key.id}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-label-primary truncate text-[14px] font-medium">{key.name}</p>
                  <code className="bg-fill-subtle text-label-secondary rounded-md px-2 py-0.5 font-mono text-[11px]">
                    {key.keyPrefix}…
                  </code>
                  {key.revokedAt ? (
                    <Badge tone="red">Revoked</Badge>
                  ) : (
                    <Badge tone="green">Active</Badge>
                  )}
                </div>
                <div className="text-label-secondary flex flex-wrap items-center gap-2 text-xs tabular-nums">
                  <span>Scopes: {key.scopes.join(", ")}</span>
                  <span aria-hidden="true">·</span>
                  <span>Created {keyDateFormatter.format(new Date(key.createdAt))}</span>
                  {key.lastUsedAt ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Last used {keyDateFormatter.format(new Date(key.lastUsedAt))}</span>
                    </>
                  ) : null}
                </div>
              </div>

              {!key.revokedAt ? (
                <ConfirmDialog
                  title={`Revoke “${key.name}”?`}
                  description="Any app using this Bearer key will immediately lose draft preview access."
                  confirmLabel="Revoke"
                  onConfirm={() => handleRevoke(key.id)}
                  trigger={
                    <Button size="sm" variant="secondary">
                      <ShieldOffIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      Revoke
                    </Button>
                  }
                />
              ) : null}
            </div>
          ))}
        </Card>
      )}

      {/* Create Key Modal */}
      <ModalDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title={createdSecret ? "Save your secret key" : "New API Key"}
        description={
          createdSecret
            ? "This secret is shown once. Store it in your environment variables."
            : "Keys are SHA-256 hashed in D1 so Loom never stores the raw token."
        }
      >
        {createdSecret ? (
          <div className="space-y-4">
            <div className="bg-surface-subtle flex items-center gap-2 rounded-xl border border-black/[0.08] p-3">
              <code className="text-label-primary flex-1 font-mono text-xs break-all">
                {createdSecret}
              </code>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  void navigator.clipboard?.writeText(createdSecret);
                  loomToast("Copied API key");
                }}
              >
                <CopyIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Copy
              </Button>
            </div>
            <div className="flex justify-end">
              <Button variant="solid" onClick={() => setCreateOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreate} className="space-y-4">
            <Field name="apiKeyName">
              <FieldLabel required>Name</FieldLabel>
              <Input
                name="apiKeyName"
                autoComplete="off"
                spellCheck={false}
                placeholder="Website Preview Environment"
                value={name}
                onValueChange={setName}
              />
            </Field>
            <SwitchControl
              label="Allow Draft Preview"
              description="Permit fetching unpublished drafts via ?preview=true."
              checked={allowDrafts}
              onCheckedChange={setAllowDrafts}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="solid" disabled={creating || !name.trim()}>
                {creating ? "Creating…" : "Create API Key"}
              </Button>
            </div>
          </form>
        )}
      </ModalDialog>
    </div>
  );
}
