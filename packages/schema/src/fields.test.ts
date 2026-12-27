import { describe, expect, it } from "vite-plus/test";

import {
  f,
  getCollectionDefinition,
  getGlobalDefinition,
  loomConfig,
  serializeLoomConfig,
  slugify,
  validateFieldData,
} from "./index.ts";

describe("slugify", () => {
  it("normalizes headlines into URL-safe slugs", () => {
    expect(slugify("Weaving Fast Websites on Cloudflare's Edge!")).toBe(
      "weaving-fast-websites-on-cloudflares-edge",
    );
    expect(slugify("  Hello---World  ")).toBe("hello-world");
  });
});

describe("validateFieldData", () => {
  const fields = {
    title: f.text({ label: "Title", required: true, maxLength: 80 }),
    slug: f.slug({ label: "Slug", from: "title", required: true }),
    category: f.select({
      label: "Category",
      defaultValue: "craft",
      options: [
        { label: "Craft", value: "craft" },
        { label: "Engineering", value: "engineering" },
      ],
    }),
    featured: f.boolean({ label: "Featured", defaultValue: false }),
    tags: f.tags({ label: "Tags" }),
    cover: f.media({ label: "Cover" }),
    meta: f.json({ label: "Meta" }),
  };

  it("rejects missing required fields when publishing", () => {
    const result = validateFieldData(fields, { title: "", slug: "" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.title).toContain("required");
      expect(result.errors.slug).toContain("required");
    }
  });

  it("allows partial drafts while applying schema defaults", () => {
    const result = validateFieldData(fields, { title: "Draft Title" }, { partial: true });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.title).toBe("Draft Title");
      expect(result.data.category).toBe("craft");
      expect(result.data.featured).toBe(false);
      expect(result.data.tags).toEqual([]);
    }
  });

  it("validates select options, comma tags, media references, and JSON objects", () => {
    const valid = validateFieldData(fields, {
      title: "Edge Guide",
      slug: "edge-guide",
      category: "engineering",
      tags: "cloudflare, d1, r2",
      cover: { id: "img-1", url: "/media/img-1", width: 1200, height: 800 },
      meta: '{"layout":"wide"}',
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.tags).toEqual(["cloudflare", "d1", "r2"]);
      expect(valid.data.meta).toEqual({ layout: "wide" });
      expect(valid.data.cover).toEqual({
        id: "img-1",
        url: "/media/img-1",
        width: 1200,
        height: 800,
      });
    }

    const invalid = validateFieldData(fields, {
      title: "Bad Select",
      slug: "bad-select",
      category: "nonexistent",
      meta: "not-json",
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.errors.category).toBeDefined();
      expect(invalid.errors.meta).toBeDefined();
    }
  });
});

describe("loomConfig helpers", () => {
  it("looks up collections and globals and serializes cleanly", () => {
    expect(getCollectionDefinition("posts")?.label).toBe("Journal Posts");
    expect(getCollectionDefinition("unknown")).toBeUndefined();
    expect(getGlobalDefinition("site-settings")?.label).toBe("Site Settings");

    const serialized = serializeLoomConfig(loomConfig);
    expect(serialized.collections.map((c) => c.slug)).toEqual(["pages", "posts", "authors"]);
    expect(serialized.globals.map((g) => g.slug)).toEqual(["site-settings", "navigation"]);
  });
});
