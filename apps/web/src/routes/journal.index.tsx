import { Link, createFileRoute } from "@tanstack/react-router";

import { formatCategoryLabel, formatEditorialDate, getLoomClient } from "../lib/loom.ts";

export const Route = createFileRoute("/journal/")({
  loader: async () => {
    const loom = getLoomClient();
    try {
      const res = await loom.collection("posts").list({ limit: 50 });
      return { posts: res.entries };
    } catch {
      return { posts: [] };
    }
  },
  head: () => ({
    meta: [{ title: "Journal" }],
  }),
  component: JournalIndexPage,
});

function JournalIndexPage() {
  const { posts } = Route.useLoaderData();

  return (
    <div className="space-y-10">
      <header className="border-rule border-b pb-6">
        <h1 className="text-ink-900 font-serif text-3xl font-normal tracking-[-0.025em] text-balance">
          Journal
        </h1>
      </header>

      {posts.length === 0 ? (
        <p className="text-ink-500 font-serif text-base italic">No published posts yet.</p>
      ) : (
        <div className="divide-rule divide-y">
          {posts.map((post) => (
            <article key={post.id} className="py-8 first:pt-0">
              <Link
                to="/journal/$slug"
                params={{ slug: post.slug }}
                className="group focus-visible:outline-ink-900 block space-y-2.5 focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                <div className="text-ink-500 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs">
                  <span>{formatCategoryLabel(post.data.category) ?? "Journal"}</span>
                  {formatEditorialDate(post.data.publishedDate) ? (
                    <time dateTime={post.data.publishedDate ?? undefined} className="tabular-nums">
                      {formatEditorialDate(post.data.publishedDate)}
                    </time>
                  ) : null}
                </div>
                <h2 className="text-ink-900 decoration-ink-900/35 font-serif text-2xl leading-[1.2] font-normal tracking-[-0.02em] text-balance underline-offset-4 group-hover:underline">
                  {post.data.title}
                </h2>
                <p className="text-ink-600 font-serif text-base leading-[1.68] text-pretty">
                  {post.data.excerpt}
                </p>
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
