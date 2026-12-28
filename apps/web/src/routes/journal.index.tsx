import { Link, createFileRoute } from "@tanstack/react-router";

import { formatEditorialDate, getLoomClient } from "../lib/loom.ts";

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
  component: JournalIndexPage,
});

function JournalIndexPage() {
  const { posts } = Route.useLoaderData();

  return (
    <div className="space-y-10">
      <header className="border-rule space-y-2 border-b pb-6">
        <p className="text-ink-500 text-[11px] font-medium tracking-[0.12em] uppercase">Archive</p>
        <h1 className="text-ink-900 font-serif text-3xl font-normal tracking-[-0.025em]">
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
                className="group block space-y-2.5"
              >
                <div className="text-ink-500 flex flex-wrap items-center gap-2 text-[11px] tracking-[0.12em] uppercase">
                  <span>{post.data.category ?? "Journal"}</span>
                  {formatEditorialDate(post.data.publishedDate) ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{formatEditorialDate(post.data.publishedDate)}</span>
                    </>
                  ) : null}
                  {post.data.readingTime ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{post.data.readingTime} min read</span>
                    </>
                  ) : null}
                </div>
                <h2 className="text-ink-900 decoration-ink-900/35 font-serif text-2xl leading-[1.2] font-normal tracking-[-0.02em] underline-offset-4 group-hover:underline">
                  {post.data.title}
                </h2>
                <p className="text-ink-600 font-serif text-base leading-[1.68]">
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
