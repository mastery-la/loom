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
        <h1 className="font-serif text-3xl font-semibold text-ink-950">Page not found</h1>
        <p className="text-sm text-ink-500">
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
      <header className="space-y-3 border-b border-linen-200 pb-8">
        {page.data.eyebrow ? (
          <p className="text-xs font-semibold tracking-widest text-indigo-600 uppercase">
            {page.data.eyebrow}
          </p>
        ) : null}
        <h1 className="font-serif text-4xl font-semibold tracking-tight text-ink-950">
          {page.data.title}
        </h1>
        {page.data.summary ? (
          <p className="text-lg leading-relaxed text-ink-500">{page.data.summary}</p>
        ) : null}
      </header>

      {page.data.heroImage ? (
        <div className="overflow-hidden rounded-2xl border border-linen-200 bg-linen-100">
          <img
            src={loom.media.url(page.data.heroImage, { width: 1200, format: "auto" })}
            alt={page.data.heroImage.alt ?? page.data.title}
            className="w-full object-cover"
          />
        </div>
      ) : null}

      <div
        className="text-base leading-8 text-ink-700"
        dangerouslySetInnerHTML={{
          __html: `<p class="leading-8 text-ink-700">${renderMarkdownHtml(page.data.body)}</p>`,
        }}
      />
    </article>
  );
}
