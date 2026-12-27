import { entries, globals } from "@loom/db";
import { count } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";

import { ContentService } from "./content.ts";
import { Database } from "./database.ts";

import type { LoomEnv } from "../env.ts";
import type { DatabaseError } from "../errors.ts";

export class BootstrapService extends Context.Service<
  BootstrapService,
  {
    readonly seedIfEmpty: () => Effect.Effect<{ readonly seeded: boolean }, DatabaseError, LoomEnv>;
  }
>()("loom/api/services/BootstrapService") {
  static readonly layer = Layer.effect(
    BootstrapService,
    Effect.gen(function* () {
      const database = yield* Database;
      const content = yield* ContentService;

      const seedIfEmpty = Effect.fn("BootstrapService.seedIfEmpty")(function* () {
        const counts = yield* database.query("bootstrap.countEntries", (db) =>
          db.select({ value: count() }).from(entries),
        );
        if ((counts[0]?.value ?? 0) > 0) {
          return { seeded: false };
        }

        const author = yield* content
          .createEntry({
            collection: "authors",
            status: "published",
            data: {
              name: "Clara Vance",
              slug: "clara-vance",
              role: "Editorial Director",
              bio: "Writing about craft, calm software, and publishing infrastructure at the edge.",
              website: "https://github.com/mastery-la/loom",
            },
          })
          .pipe(Effect.catch(() => Effect.succeed(null)));

        yield* content
          .createEntry({
            collection: "pages",
            status: "published",
            data: {
              title: "About Loom",
              slug: "about",
              eyebrow: "Built for Websites",
              summary:
                "Loom is a self-hosted Cloudflare CMS designed to live right beside your website inside one clean TypeScript monorepo.",
              showInNav: true,
              body: `## One repo, zero glue code

Loom was designed to be forked. Your content schema lives in \`packages/schema/src/loom.config.ts\`, your editorial studio lives in \`apps/studio\`, your Effect-TS API runs on Cloudflare Workers in \`apps/api\`, and your public website lives right alongside them in \`apps/web\`.

### Native Cloudflare primitives

- **D1 + Drizzle ORM** for fast SQLite content storage and versioned revisions
- **R2 + Cloudflare Images** for durable asset storage and on-the-fly edge image transforms
- **Cloudflare Email Service + Better Auth** for passwordless 6-digit email OTP sign-in
- **Alchemy Single Stack** so one \`pnpm deploy\` provisions and wires everything together`,
              seoTitle: "About Loom — Self-Hosted Cloudflare CMS",
              seoDescription:
                "Learn how Loom combines Cloudflare D1, R2, Images, Effect-TS, Drizzle, TanStack Start, and UI SDK into a forkable monorepo template.",
            },
          })
          .pipe(Effect.ignore);

        yield* content
          .createEntry({
            collection: "posts",
            status: "published",
            data: {
              title: "Weaving a calmer CMS on Cloudflare Workers",
              slug: "weaving-a-calmer-cms-on-cloudflare-workers",
              excerpt:
                "Why we paired code-first TypeScript schemas, Effect-TS services, and Cloudflare's native storage primitives into a single forkable monorepo.",
              category: "craft",
              author: author?.id ?? null,
              publishedDate: "2026-12-20",
              readingTime: 4,
              featured: true,
              tags: ["cloudflare", "architecture", "effect-ts"],
              body: `Most websites don't need a sprawling SaaS CMS with per-seat billing and brittle webhooks. They need a quiet, fast editorial studio that speaks the exact same TypeScript types as the frontend.

### Code-first schemas, tactile editing

When you add a field in \`packages/schema/src/loom.config.ts\`, two things happen at once:

1. **Loom Studio** immediately renders the right form controls, validation rules, and status workflows.
2. **\`@loom/client\`** infers the updated response types in \`apps/web\` with zero codegen step.

### Composable backend bricks

Under the hood, \`apps/api\` is assembled from focused Effect-TS services — \`Database\`, \`MediaStorage\`, \`EmailService\`, \`AuthService\`, \`ContentService\`, and \`MediaService\` — each wired cleanly through Effect Layers.`,
            },
          })
          .pipe(Effect.ignore);

        yield* content
          .createEntry({
            collection: "posts",
            status: "published",
            data: {
              title: "Edge image delivery with R2 and Cloudflare Images",
              slug: "edge-image-delivery-with-r2-and-cloudflare-images",
              excerpt:
                "Store original assets once in R2 and serve AVIF/WebP variants at any dimension with Cloudflare's native Images binding.",
              category: "engineering",
              author: author?.id ?? null,
              publishedDate: "2026-12-23",
              readingTime: 3,
              featured: false,
              tags: ["r2", "cloudflare-images", "media"],
              body: `Upload any image in Loom Studio's Media Library and Loom stores the original bytes in **Cloudflare R2**, inspects its true dimensions via the **Cloudflare Images binding**, and records searchable metadata in **D1**.

When your frontend renders an image via \`loom.media.url(asset, { width: 1200, format: "auto" })\`, the Worker transforms and caches the exact size and modern format (AVIF or WebP) at the edge.`,
            },
          })
          .pipe(Effect.ignore);

        yield* content
          .createEntry({
            collection: "posts",
            status: "draft",
            data: {
              title: "Upcoming launch checklist (Draft)",
              slug: "upcoming-launch-checklist",
              excerpt:
                "A work-in-progress draft demonstrating Loom Studio's draft/published workflow and revision history.",
              category: "notes",
              author: author?.id ?? null,
              publishedDate: "2026-12-27",
              readingTime: 2,
              featured: false,
              tags: ["draft", "workflow"],
              body: `Draft entries stay invisible on the public Delivery API until you click **Publish** in Loom Studio — or pass a scoped preview API key with \`?preview=true\`.`,
            },
          })
          .pipe(Effect.ignore);

        const globalCount = yield* database.query("bootstrap.countGlobals", (db) =>
          db.select({ value: count() }).from(globals),
        );
        if ((globalCount[0]?.value ?? 0) === 0) {
          yield* content
            .upsertGlobal("site-settings", {
              siteName: "Loom Editorial",
              tagline: "Thoughtfully woven content on the Cloudflare edge.",
              description:
                "A fast, self-hosted website powered by Loom CMS — fork this repo to launch your own site and studio in minutes.",
              footerNote: "Woven with Loom CMS · Cloudflare Workers, D1, R2 & Images.",
              contactEmail: "hello@example.com",
            })
            .pipe(Effect.ignore);

          yield* content
            .upsertGlobal("navigation", {
              announcementText:
                "Forkable Cloudflare CMS monorepo template · Powered by Alchemy & Effect-TS",
              primaryCtaLabel: "Read the Journal",
              primaryCtaHref: "/journal",
              links: {
                header: [
                  { label: "Home", href: "/" },
                  { label: "Journal", href: "/journal" },
                  { label: "About", href: "/about" },
                ],
              },
            })
            .pipe(Effect.ignore);
        }

        return { seeded: true };
      });

      return BootstrapService.of({ seedIfEmpty });
    }),
  );
}
