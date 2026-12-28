import { Link, createFileRoute } from "@tanstack/react-router";

import { formatEditorialDate, getLoomClient, renderMarkdownHtml } from "../lib/loom.ts";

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
      <div className="space-y-4 py-16 text-center">
        <h1 className="text-ink-900 font-serif text-3xl font-normal">Post not found</h1>
        <Link
          to="/journal"
          className="text-ink-600 hover:text-ink-900 inline-block text-xs tracking-[0.1em] uppercase"
        >
          ← Journal
        </Link>
      </div>
    );
  }

  return (
    <article className="space-y-9">
      <div>
        <Link
          to="/journal"
          className="text-ink-500 hover:text-ink-900 text-[11px] font-medium tracking-[0.12em] uppercase transition-colors"
        >
          ← Journal
        </Link>
      </div>

      <header className="border-rule space-y-4 border-b pb-8">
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
        <h1 className="text-ink-900 font-serif text-3xl leading-[1.12] font-normal tracking-[-0.025em] sm:text-[2.6rem]">
          {post.data.title}
        </h1>
        <p className="text-ink-600 font-serif text-xl leading-[1.55] italic">{post.data.excerpt}</p>
      </header>

      {post.data.coverImage ? (
        <figure className="space-y-2">
          <img
            src={loom.media.url(post.data.coverImage, { width: 1200, format: "auto" })}
            alt={post.data.coverImage.alt ?? post.data.title}
            className="w-full object-cover"
          />
          {post.data.coverImage.alt ? (
            <figcaption className="text-ink-500 text-xs">{post.data.coverImage.alt}</figcaption>
          ) : null}
        </figure>
      ) : null}

      <div
        className="text-ink-700 font-serif text-[1.125rem] leading-[1.8]"
        dangerouslySetInnerHTML={{
          __html: `<p class="font-serif text-[1.125rem] leading-[1.8] text-ink-700">${renderMarkdownHtml(post.data.body)}</p>`,
        }}
      />

      {post.data.tags && post.data.tags.length > 0 ? (
        <div className="border-rule text-ink-500 flex flex-wrap gap-x-4 gap-y-1 border-t pt-6 text-xs">
          {post.data.tags.map((tag) => (
            <span key={tag}>#{tag}</span>
          ))}
        </div>
      ) : null}
    </article>
  );
}
