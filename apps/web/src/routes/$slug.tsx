import { Link, createFileRoute } from "@tanstack/react-router";

import { getLoomClient, renderMarkdownHtml } from "../lib/loom.ts";

export const Route = createFileRoute("/$slug")({
  loader: async ({ params }) => {
    const loom = getLoomClient();
    try {
      const page = await loom.collection("pages").bySlug(params.slug);
      return { page };
    } catch {
      return { page: null };
    }
  },
  component: DynamicCmsPage,
});

function DynamicCmsPage() {
  const { page } = Route.useLoaderData();
  const loom = getLoomClient();

  if (!page) {
    return (
      <div className="space-y-4 py-16 text-center">
        <h1 className="text-ink-950 font-serif text-3xl font-semibold">Page not found</h1>
        <p className="text-ink-500 text-sm">
          Create and publish a page with this slug inside Loom Studio to see it here.
        </p>
        <Link to="/" className="inline-block text-sm font-semibold text-indigo-600">
          ← Return Home
        </Link>
      </div>
    );
  }

  return (
    <article className="mx-auto max-w-2xl space-y-8">
      <header className="border-linen-200 space-y-3 border-b pb-8">
        {page.data.eyebrow ? (
          <p className="text-xs font-semibold tracking-widest text-indigo-600 uppercase">
            {page.data.eyebrow}
          </p>
        ) : null}
        <h1 className="text-ink-950 font-serif text-4xl font-semibold tracking-tight">
          {page.data.title}
        </h1>
        {page.data.summary ? (
          <p className="text-ink-500 text-lg leading-relaxed">{page.data.summary}</p>
        ) : null}
      </header>

      {page.data.heroImage ? (
        <div className="border-linen-200 bg-linen-100 overflow-hidden rounded-2xl border">
          <img
            src={loom.media.url(page.data.heroImage, { width: 1200, format: "auto" })}
            alt={page.data.heroImage.alt ?? page.data.title}
            className="w-full object-cover"
          />
        </div>
      ) : null}

      <div
        className="text-ink-700 text-base leading-8"
        dangerouslySetInnerHTML={{
          __html: `<p class="leading-8 text-ink-700">${renderMarkdownHtml(page.data.body)}</p>`,
        }}
      />
    </article>
  );
}
