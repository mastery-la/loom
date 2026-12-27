import { Link, createFileRoute } from "@tanstack/react-router";

import { getLoomClient } from "../lib/loom.ts";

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
    <div className="space-y-8">
      <div className="border-linen-200 space-y-2 border-b pb-6">
        <p className="text-xs font-semibold tracking-widest text-indigo-600 uppercase">Journal</p>
        <h1 className="text-ink-950 font-serif text-4xl font-semibold">Stories & Field Notes</h1>
        <p className="text-ink-500 max-w-xl text-sm">
          Published articles fetched directly from Loom’s Delivery API with full TypeScript types
          from <code className="font-mono">@loom/schema</code>.
        </p>
      </div>

      {posts.length === 0 ? (
        <p className="text-ink-500 text-sm">No published posts yet.</p>
      ) : (
        <div className="divide-linen-200 divide-y">
          {posts.map((post) => (
            <article key={post.id} className="py-7">
              <Link
                to="/journal/$slug"
                params={{ slug: post.slug }}
                className="group block space-y-2"
              >
                <div className="text-ink-500 flex items-center gap-2 text-xs">
                  <span className="font-semibold text-indigo-600 uppercase">
                    {post.data.category ?? "editorial"}
                  </span>
                  {post.data.publishedDate ? (
                    <>
                      <span>·</span>
                      <span>{post.data.publishedDate}</span>
                    </>
                  ) : null}
                  {post.data.readingTime ? (
                    <>
                      <span>·</span>
                      <span>{post.data.readingTime} min read</span>
                    </>
                  ) : null}
                </div>
                <h2 className="text-ink-950 font-serif text-2xl font-semibold group-hover:text-indigo-600">
                  {post.data.title}
                </h2>
                <p className="text-ink-500 max-w-2xl text-sm leading-relaxed">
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
