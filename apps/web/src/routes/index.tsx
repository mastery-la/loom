import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";

import { getLoomClient, getStudioUrl } from "../lib/loom.ts";

export const Route = createFileRoute("/")({
  loader: async () => {
    const loom = getLoomClient();
    try {
      const [settings, postsRes, pagesRes] = await Promise.all([
        loom.global("site-settings").get(),
        loom.collection("posts").list({ limit: 6 }),
        loom.collection("pages").list({ limit: 6 }),
      ]);
      return {
        connected: true,
        settings: settings?.data ?? null,
        posts: postsRes.entries,
        pages: pagesRes.entries,
      };
    } catch {
      return {
        connected: false,
        settings: null,
        posts: [],
        pages: [],
      };
    }
  },
  component: HomePage,
});

function HomePage() {
  const { connected, settings, posts, pages } = Route.useLoaderData();
  const loom = getLoomClient();
  const featured = posts.find((p) => p.data.featured) ?? posts[0] ?? null;
  const remaining = featured ? posts.filter((p) => p.id !== featured.id) : posts;

  return (
    <div className="space-y-16">
      {/* Editorial Hero */}
      <section className="border-linen-200 space-y-5 border-b pb-12">
        <p className="text-xs font-semibold tracking-widest text-indigo-600 uppercase">
          Starter Website · Powered by Loom CMS
        </p>
        <h1 className="text-ink-950 max-w-3xl font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
          {settings?.tagline || "Thoughtfully woven content on the Cloudflare edge."}
        </h1>
        <p className="text-ink-500 max-w-2xl text-base leading-relaxed">
          {settings?.description ||
            "Fork this monorepo to build your public website right next to your self-hosted Cloudflare CMS."}
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            to="/journal"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
          >
            Read the Journal
            <ArrowRightIcon className="h-4 w-4" aria-hidden="true" />
          </Link>
          <a
            href={getStudioUrl()}
            target="_blank"
            rel="noreferrer"
            className="border-linen-300 text-ink-900 hover:bg-linen-100 inline-flex items-center gap-2 rounded-xl border bg-white px-5 py-2.5 text-sm font-medium transition-colors"
          >
            Edit Content in Loom Studio
          </a>
        </div>
      </section>

      {!connected ? (
        <div className="border-linen-300 bg-linen-100 text-ink-700 rounded-2xl border p-6 text-sm">
          <p className="text-ink-950 font-semibold">Waiting for Loom API</p>
          <p className="mt-1">
            Start the unified stack with <code className="font-mono">pnpm dev</code> so{" "}
            <code className="font-mono">apps/web</code> can load live published entries from{" "}
            <code className="font-mono">apps/api</code>.
          </p>
        </div>
      ) : null}

      {/* Featured Story */}
      {featured ? (
        <section className="space-y-4">
          <p className="text-ink-500 text-xs font-semibold tracking-widest uppercase">
            Featured Story
          </p>
          <Link
            to="/journal/$slug"
            params={{ slug: featured.slug }}
            className="group border-linen-200 grid gap-6 overflow-hidden rounded-3xl border bg-white p-6 shadow-xs transition-all hover:border-indigo-600/40 sm:p-8 md:grid-cols-[1.2fr_1fr]"
          >
            <div className="flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 uppercase">
                  <span>{featured.data.category ?? "editorial"}</span>
                  {featured.data.readingTime ? (
                    <>
                      <span>·</span>
                      <span className="text-ink-500">{featured.data.readingTime} min read</span>
                    </>
                  ) : null}
                </div>
                <h2 className="text-ink-950 font-serif text-3xl font-semibold transition-colors group-hover:text-indigo-600">
                  {featured.data.title}
                </h2>
                <p className="text-ink-500 text-sm leading-relaxed">{featured.data.excerpt}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600">
                Read article
                <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>

            {featured.data.coverImage ? (
              <div className="bg-linen-200 overflow-hidden rounded-2xl">
                <img
                  src={loom.media.url(featured.data.coverImage, {
                    width: 900,
                    height: 600,
                    fit: "cover",
                    format: "auto",
                  })}
                  alt={featured.data.coverImage.alt ?? featured.data.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
            ) : (
              <div className="web-weave-panel border-linen-200 flex items-center justify-center rounded-2xl border p-8 text-center">
                <p className="text-ink-500 max-w-xs font-serif text-lg italic">
                  Attach a cover image in Loom Studio to preview Cloudflare Images delivery here.
                </p>
              </div>
            )}
          </Link>
        </section>
      ) : null}

      {/* Latest Posts */}
      {remaining.length > 0 ? (
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-ink-950 font-serif text-2xl font-semibold">Latest Journal</h2>
            <Link
              to="/journal"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View all posts →
            </Link>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            {remaining.map((post) => (
              <Link
                key={post.id}
                to="/journal/$slug"
                params={{ slug: post.slug }}
                className="group border-linen-200 flex flex-col justify-between rounded-2xl border bg-white p-6 transition-all hover:border-indigo-600/40"
              >
                <div className="space-y-2.5">
                  <p className="text-[11px] font-semibold tracking-wider text-indigo-600 uppercase">
                    {post.data.category ?? "journal"}
                    {post.data.publishedDate ? ` · ${post.data.publishedDate}` : ""}
                  </p>
                  <h3 className="text-ink-950 font-serif text-xl font-semibold group-hover:text-indigo-600">
                    {post.data.title}
                  </h3>
                  <p className="text-ink-500 text-sm leading-relaxed">{post.data.excerpt}</p>
                </div>
                <span className="text-ink-700 mt-5 inline-flex items-center gap-1 text-xs font-semibold group-hover:text-indigo-600">
                  Read more <ArrowRightIcon className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Pages */}
      {pages.length > 0 ? (
        <section className="border-linen-200 space-y-4 border-t pt-10">
          <h2 className="text-ink-950 font-serif text-2xl font-semibold">Pages</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {pages.map((page) => (
              <Link
                key={page.id}
                to="/$slug"
                params={{ slug: page.slug }}
                className="border-linen-200 bg-linen-100/60 rounded-2xl border p-5 transition-colors hover:border-indigo-600/40 hover:bg-white"
              >
                <p className="text-ink-950 font-serif text-lg font-semibold">{page.data.title}</p>
                {page.data.summary ? (
                  <p className="text-ink-500 mt-1 text-sm">{page.data.summary}</p>
                ) : null}
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
