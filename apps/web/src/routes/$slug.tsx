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
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData?.page?.data.seoTitle || loaderData?.page?.data.title || "Page not found",
      },
    ],
  }),
  component: DynamicCmsPage,
});

function DynamicCmsPage() {
  const { page } = Route.useLoaderData();
  const loom = getLoomClient();

  if (!page) {
    return (
      <div className="space-y-4 py-16 text-center">
        <h1 className="text-ink-900 font-serif text-3xl font-normal">Page not found</h1>
        <p className="text-ink-500 text-sm">
          Publish a page with this slug in Loom Studio to display it here.
        </p>
        <Link
          to="/"
          className="text-ink-600 hover:text-ink-900 inline-block text-xs hover:underline"
        >
          ← Home
        </Link>
      </div>
    );
  }

  return (
    <article className="space-y-9">
      <header className="border-rule space-y-3 border-b pb-8">
        {page.data.eyebrow ? <p className="text-ink-500 text-xs">{page.data.eyebrow}</p> : null}
        <h1 className="text-ink-900 font-serif text-3xl leading-[1.12] font-normal tracking-[-0.025em] text-balance sm:text-[2.5rem]">
          {page.data.title}
        </h1>
        {page.data.summary ? (
          <p className="text-ink-600 font-serif text-xl leading-[1.55] text-pretty italic">
            {page.data.summary}
          </p>
        ) : null}
      </header>

      {page.data.heroImage ? (
        <figure className="space-y-2">
          <img
            src={loom.media.url(page.data.heroImage, { width: 1200, format: "auto" })}
            width={page.data.heroImage.width ?? 1200}
            height={page.data.heroImage.height ?? 750}
            fetchPriority="high"
            alt={page.data.heroImage.alt ?? page.data.title}
            className="w-full object-cover"
          />
          {page.data.heroImage.alt ? (
            <figcaption className="text-ink-500 text-xs">{page.data.heroImage.alt}</figcaption>
          ) : null}
        </figure>
      ) : null}

      <div
        className="text-ink-700 font-serif text-[1.125rem] leading-[1.8]"
        dangerouslySetInnerHTML={{
          __html: `<p class="font-serif text-[1.125rem] leading-[1.8] text-ink-700">${renderMarkdownHtml(page.data.body)}</p>`,
        }}
      />
    </article>
  );
}
