import { Link, createFileRoute } from "@tanstack/react-router";

import {
  formatCategoryLabel,
  formatEditorialDate,
  getLoomClient,
  renderMarkdownHtml,
} from "../lib/loom.ts";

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
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData?.post?.data.title ?? "Post not found" }],
  }),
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
          className="text-ink-600 hover:text-ink-900 inline-block text-xs hover:underline"
        >
          ← Back to Journal
        </Link>
      </div>
    );
  }

  const formattedDate = formatEditorialDate(post.data.publishedDate);

  return (
    <article className="space-y-9">
      <div>
        <Link
          to="/journal"
          className="text-ink-500 hover:text-ink-900 focus-visible:outline-ink-900 text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          ← Journal
        </Link>
      </div>

      <header className="border-rule space-y-4 border-b pb-8">
        <div className="text-ink-500 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs">
          <span>{formatCategoryLabel(post.data.category) ?? "Journal"}</span>
          <div className="flex items-center gap-3 tabular-nums">
            {formattedDate ? (
              <time dateTime={post.data.publishedDate ?? undefined}>{formattedDate}</time>
            ) : null}
            {post.data.readingTime ? <span>{post.data.readingTime} min read</span> : null}
          </div>
        </div>
        <h1 className="text-ink-900 font-serif text-3xl leading-[1.12] font-normal tracking-[-0.025em] text-balance sm:text-[2.6rem]">
          {post.data.title}
        </h1>
        <p className="text-ink-600 font-serif text-xl leading-[1.55] text-pretty italic">
          {post.data.excerpt}
        </p>
      </header>

      {post.data.coverImage ? (
        <figure className="space-y-2">
          <img
            src={loom.media.url(post.data.coverImage, { width: 1200, format: "auto" })}
            width={post.data.coverImage.width ?? 1200}
            height={post.data.coverImage.height ?? 750}
            fetchPriority="high"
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
