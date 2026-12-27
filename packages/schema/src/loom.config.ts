import { defineCollection, defineGlobal, defineLoomConfig } from "./define.ts";
import { f } from "./fields.ts";

import type { CollectionDefinition, GlobalDefinition } from "./define.ts";

/**
 * Loom Content Schema
 *
 * Edit this file to model your website's collections and global documents.
 * Loom Studio automatically generates editing forms, validation, and delivery
 * endpoints from these definitions, and `@loom/client` infers exact TypeScript
 * types for your frontend app in `apps/web`.
 */
export const pages = defineCollection({
  slug: "pages",
  label: "Pages",
  singularLabel: "Page",
  description: "Landing pages, about pages, and evergreen site routes.",
  icon: "file-text",
  titleField: "title",
  slugField: "slug",
  fields: {
    title: f.text({
      label: "Title",
      placeholder: "About Our Studio",
      required: true,
    }),
    slug: f.slug({
      label: "URL Slug",
      from: "title",
      required: true,
    }),
    eyebrow: f.text({
      label: "Eyebrow",
      placeholder: "Our Story",
      description: "Short kicker displayed above the headline.",
    }),
    summary: f.textarea({
      label: "Summary",
      placeholder: "A concise introduction shown at the top of the page.",
      rows: 3,
    }),
    heroImage: f.media({
      label: "Hero Image",
      description: "Optimized automatically through Cloudflare Images.",
    }),
    body: f.richText({
      label: "Page Body",
      placeholder: "Write your page content in Markdown...",
      required: true,
    }),
    showInNav: f.boolean({
      label: "Show in Navigation",
      description: "Include this page in the main site header.",
      defaultValue: false,
    }),
    seoTitle: f.text({
      label: "SEO Title",
      placeholder: "Optional search engine title override",
    }),
    seoDescription: f.textarea({
      label: "SEO Description",
      placeholder: "Short description for search snippets and social cards.",
      rows: 2,
    }),
  },
});

export const authors = defineCollection({
  slug: "authors",
  label: "Authors",
  singularLabel: "Author",
  description: "Writers, editors, and contributors featured across your site.",
  icon: "users",
  titleField: "name",
  slugField: "slug",
  fields: {
    name: f.text({
      label: "Full Name",
      placeholder: "Clara Vance",
      required: true,
    }),
    slug: f.slug({
      label: "Slug",
      from: "name",
      required: true,
    }),
    role: f.text({
      label: "Role",
      placeholder: "Editorial Director",
    }),
    bio: f.textarea({
      label: "Bio",
      placeholder: "A short biography for author cards.",
      rows: 3,
    }),
    avatar: f.media({
      label: "Portrait",
    }),
    website: f.text({
      label: "Website",
      placeholder: "https://example.com",
    }),
  },
});

export const posts = defineCollection({
  slug: "posts",
  label: "Journal Posts",
  singularLabel: "Post",
  description: "Articles, announcements, essays, and release notes.",
  icon: "book-open",
  titleField: "title",
  slugField: "slug",
  fields: {
    title: f.text({
      label: "Headline",
      placeholder: "Weaving fast websites on the Cloudflare edge",
      required: true,
    }),
    slug: f.slug({
      label: "Slug",
      from: "title",
      required: true,
    }),
    excerpt: f.textarea({
      label: "Excerpt",
      placeholder: "A one or two sentence teaser for archive listings.",
      rows: 3,
      required: true,
    }),
    category: f.select({
      label: "Category",
      defaultValue: "craft",
      options: [
        { label: "Craft & Design", value: "craft" },
        { label: "Engineering", value: "engineering" },
        { label: "Announcements", value: "announcements" },
        { label: "Field Notes", value: "notes" },
      ],
    }),
    author: f.relation({
      label: "Author",
      collection: "authors",
      description: "Link an author entry from the Authors collection.",
    }),
    coverImage: f.media({
      label: "Cover Image",
    }),
    publishedDate: f.date({
      label: "Publish Date",
    }),
    readingTime: f.number({
      label: "Reading Time (min)",
      min: 1,
      max: 120,
      defaultValue: 4,
    }),
    featured: f.boolean({
      label: "Featured Post",
      description: "Highlight this story at the top of the home page.",
      defaultValue: false,
    }),
    tags: f.tags({
      label: "Tags",
      placeholder: "cloudflare, cms, design",
    }),
    body: f.richText({
      label: "Article Body",
      placeholder: "Write your story in Markdown...",
      required: true,
    }),
  },
});

export const siteSettings = defineGlobal({
  slug: "site-settings",
  label: "Site Settings",
  description: "Global site identity, metadata, and brand preferences.",
  icon: "sliders",
  fields: {
    siteName: f.text({
      label: "Site Name",
      required: true,
      defaultValue: "Loom Editorial",
    }),
    tagline: f.text({
      label: "Tagline",
      defaultValue: "Thoughtfully woven content on the Cloudflare edge.",
    }),
    description: f.textarea({
      label: "Site Description",
      rows: 3,
      defaultValue: "A fast, calm website powered by Loom CMS, D1, R2, and Cloudflare Images.",
    }),
    logo: f.media({
      label: "Brand Mark",
    }),
    footerNote: f.text({
      label: "Footer Note",
      defaultValue: "Crafted with Loom CMS on Cloudflare Workers.",
    }),
    contactEmail: f.text({
      label: "Contact Email",
      placeholder: "hello@example.com",
    }),
  },
});

export const navigation = defineGlobal({
  slug: "navigation",
  label: "Navigation",
  description: "Header announcement banner, primary CTA, and structured link sets.",
  icon: "compass",
  fields: {
    announcementText: f.text({
      label: "Announcement Bar",
      placeholder: "Optional short announcement shown above the header",
    }),
    primaryCtaLabel: f.text({
      label: "Primary CTA Label",
      defaultValue: "Open Studio",
    }),
    primaryCtaHref: f.text({
      label: "Primary CTA URL",
      defaultValue: "/journal",
    }),
    links: f.json({
      label: "Navigation Links (JSON)",
      description: "Array of { label, href } links for the site header.",
      defaultValue: {
        header: [
          { label: "Journal", href: "/journal" },
          { label: "About", href: "/about" },
        ],
      },
    }),
  },
});

export const loomConfig = defineLoomConfig({
  name: "Loom",
  description: "Self-hosted Cloudflare CMS built with Effect, Drizzle, TanStack Start, and UI SDK.",
  collections: {
    pages,
    posts,
    authors,
  },
  globals: {
    "site-settings": siteSettings,
    navigation,
  },
});

export type AppLoomConfig = typeof loomConfig;
export type AppCollectionSlug = keyof AppLoomConfig["collections"];
export type AppGlobalSlug = keyof AppLoomConfig["globals"];

const collectionsBySlug = new Map<string, CollectionDefinition>(
  Object.values(loomConfig.collections).map((col) => [col.slug, col]),
);

const globalsBySlug = new Map<string, GlobalDefinition>(
  Object.values(loomConfig.globals).map((glob) => [glob.slug, glob]),
);

export function getCollectionDefinition(slug: string): CollectionDefinition | undefined {
  return collectionsBySlug.get(slug);
}

export function getGlobalDefinition(slug: string): GlobalDefinition | undefined {
  return globalsBySlug.get(slug);
}

export function listCollectionDefinitions(): ReadonlyArray<CollectionDefinition> {
  return [...collectionsBySlug.values()];
}

export function listGlobalDefinitions(): ReadonlyArray<GlobalDefinition> {
  return [...globalsBySlug.values()];
}
