import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeftIcon } from "lucide-react";

import { getLoomClient, renderMarkdownHtml } from "../lib/loom.ts";

export const Route = createFileRoute("/journal/$slug")({
  loader: async ({ params }) => {
    const loom = getLoomClient();
    try {
      const post = await loom.collection("posts").bySlug(params.slug);
      return { post };
    } catch {
      return { post: null };
    }
  },
  component: JournalPostPage,
});

function JournalPostPage() {
  const { post } = Route.useLoaderData();
  const loom = getLoomClient();

  if (!post) {
    return (
      <div className="space-y-4 py-12 text-center">
        <h1 className="text-ink-950 font-serif text-3xl font-semibold">Post not found</h1>
        <Link to="/journal" className="text-sm font-semibold text-indigo-600">
          ← Back to Journal
        </Link>
      </div>
    );
  }

  return (
    <article className="mx-auto max-w-2xl space-y-8">
      <Link
        to="/journal"
        className="text-ink-500 hover:text-ink-950 inline-flex items-center gap-1.5 text-xs font-semibold"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" aria-hidden="true" />
        Back to Journal
      </Link>

      <header className="space-y-4">
        <div className="text-ink-500 flex flex-wrap items-center gap-2 text-xs">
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
        <h1 className="text-ink-950 font-serif text-4xl font-semibold tracking-tight">
          {post.data.title}
        </h1>
        <p className="text-ink-500 text-lg leading-relaxed">{post.data.excerpt}</p>
      </header>

      {post.data.coverImage ? (
        <div className="border-linen-200 bg-linen-100 overflow-hidden rounded-2xl border">
          <img
            src={loom.media.url(post.data.coverImage, { width: 1200, format: "auto" })}
            alt={post.data.coverImage.alt ?? post.data.title}
            className="w-full object-cover"
          />
        </div>
      ) : null}

      <div
        className="prose-loom text-ink-700 text-base leading-8"
        dangerouslySetInnerHTML={{
          __html: `<p class="leading-8 text-ink-700">${renderMarkdownHtml(post.data.body)}</p>`,
        }}
      />

      {post.data.tags && post.data.tags.length > 0 ? (
        <div className="border-linen-200 flex flex-wrap gap-2 border-t pt-6">
          {post.data.tags.map((tag) => (
            <span
              key={tag}
              className="border-linen-300 bg-linen-100 text-ink-700 rounded-full border px-3 py-1 text-xs font-medium"
            >
              #{tag}
            </span>
          ))}
        </div>
      ) : null}
    </article>
  );
}
