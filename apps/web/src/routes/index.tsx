import { Link, createFileRoute } from "@tanstack/react-router";

import { formatCategoryLabel, formatEditorialDate, getLoomClient } from "../lib/loom.ts";

export const Route = createFileRoute("/")({
  loader: async () => {
    const loom = getLoomClient();
    try {
      const [settings, postsRes, pagesRes] = await Promise.all([
        loom.global("site-settings").get(),
        loom.collection("posts").list({ limit: 12 }),
        loom.collection("pages").list({ limit: 10 }),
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
  const lead = posts.find((p) => p.data.featured) ?? posts[0] ?? null;
  const stream = lead ? posts.filter((p) => p.id !== lead.id) : posts;

  return (
    <div className="space-y-14">
      {/* Quiet Editorial Intro */}
      {settings?.tagline || settings?.description ? (
        <section className="border-rule border-b pb-10">
          {settings.tagline ? (
            <p className="text-ink-700 font-serif text-lg leading-relaxed text-pretty italic">
              {settings.tagline}
            </p>
          ) : null}
          {settings.description ? (
            <p className="text-ink-500 mt-2 text-sm leading-relaxed text-pretty">
              {settings.description}
            </p>
          ) : null}
        </section>
      ) : null}

      {!connected ? (
        <section className="border-rule text-ink-600 border-y py-8 text-sm leading-relaxed">
          <p className="text-ink-900 font-medium">Loom API is not reachable.</p>
          <p className="mt-1">
            Run <code className="bg-wash px-1.5 py-0.5 font-mono text-xs">pnpm dev</code> to connect{" "}
            <code className="bg-wash px-1.5 py-0.5 font-mono text-xs">apps/web</code> to your local
            content API.
          </p>
        </section>
      ) : null}

      {/* Lead Story */}
      {lead ? (
        <article className="space-y-5">
          <div className="text-ink-500 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs">
            <span>{formatCategoryLabel(lead.data.category) ?? "Essay"}</span>
            {formatEditorialDate(lead.data.publishedDate) ? (
              <time dateTime={lead.data.publishedDate ?? undefined} className="tabular-nums">
                {formatEditorialDate(lead.data.publishedDate)}
              </time>
            ) : null}
          </div>

          <h1 className="text-ink-900 font-serif text-3xl leading-[1.14] font-normal tracking-[-0.025em] text-balance sm:text-[2.5rem]">
            <Link
              to="/journal/$slug"
              params={{ slug: lead.slug }}
              className="decoration-ink-900/35 focus-visible:outline-ink-900 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              {lead.data.title}
            </Link>
          </h1>

          {lead.data.coverImage ? (
            <Link to="/journal/$slug" params={{ slug: lead.slug }} className="block pt-1">
              <img
                src={loom.media.url(lead.data.coverImage, {
                  width: 1200,
                  format: "auto",
                })}
                width={lead.data.coverImage.width ?? 1200}
                height={lead.data.coverImage.height ?? 750}
                fetchPriority="high"
                alt={lead.data.coverImage.alt ?? lead.data.title}
                className="w-full object-cover"
              />
            </Link>
          ) : null}

          <p className="text-ink-600 font-serif text-[1.125rem] leading-[1.7] text-pretty">
            {lead.data.excerpt}
          </p>

          <div>
            <Link
              to="/journal/$slug"
              params={{ slug: lead.slug }}
              className="text-ink-900 border-ink-900/40 hover:border-ink-900 focus-visible:outline-ink-900 border-b pb-0.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              Continue reading
            </Link>
          </div>
        </article>
      ) : null}

      {/* Chronological Stream */}
      {stream.length > 0 ? (
        <section className="border-rule divide-rule divide-y border-t">
          {stream.map((post) => (
            <article key={post.id} className="space-y-3 py-10">
              <div className="text-ink-500 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs">
                <span>{formatCategoryLabel(post.data.category) ?? "Journal"}</span>
                {formatEditorialDate(post.data.publishedDate) ? (
                  <time dateTime={post.data.publishedDate ?? undefined} className="tabular-nums">
                    {formatEditorialDate(post.data.publishedDate)}
                  </time>
                ) : null}
              </div>

              <h2 className="text-ink-900 font-serif text-2xl leading-[1.2] font-normal tracking-[-0.02em] text-balance">
                <Link
                  to="/journal/$slug"
                  params={{ slug: post.slug }}
                  className="decoration-ink-900/35 focus-visible:outline-ink-900 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  {post.data.title}
                </Link>
              </h2>

              {post.data.coverImage ? (
                <Link to="/journal/$slug" params={{ slug: post.slug }} className="block pt-1">
                  <img
                    src={loom.media.url(post.data.coverImage, {
                      width: 1000,
                      format: "auto",
                    })}
                    width={post.data.coverImage.width ?? 1000}
                    height={post.data.coverImage.height ?? 625}
                    loading="lazy"
                    alt={post.data.coverImage.alt ?? post.data.title}
                    className="w-full object-cover"
                  />
                </Link>
              ) : null}

              <p className="text-ink-600 font-serif text-base leading-[1.7] text-pretty">
                {post.data.excerpt}
              </p>
            </article>
          ))}
        </section>
      ) : null}

      {/* Minimal Pages Index */}
      {pages.length > 0 ? (
        <section className="border-rule space-y-4 border-t pt-10">
          <h2 className="text-ink-500 text-xs font-medium">Pages</h2>
          <ul className="divide-rule divide-y">
            {pages.map((page) => (
              <li key={page.id} className="py-3.5">
                <Link
                  to="/$slug"
                  params={{ slug: page.slug }}
                  className="group focus-visible:outline-ink-900 flex flex-col gap-1 focus-visible:outline-2 focus-visible:outline-offset-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
                >
                  <span className="text-ink-900 shrink-0 font-serif text-lg font-normal group-hover:underline">
                    {page.data.title}
                  </span>
                  {page.data.summary ? (
                    <span className="text-ink-500 min-w-0 truncate text-xs">
                      {page.data.summary}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
