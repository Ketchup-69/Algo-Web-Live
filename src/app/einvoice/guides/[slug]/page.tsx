import { notFound } from "next/navigation";
import { Block, RelatedLinks } from "@/components/blocks";
import { Breadcrumb, Callback } from "@/components/einvoice/sections";
import { Container, GradientField, Heading, Section, Text } from "@/components/ui";
import { guideNext, guideNextHeading, guides } from "@/content/einvoice";
import { routes, site } from "@/content/site";
import { longDate } from "@/lib/einvoice/format";
import { pageMetadata } from "@/lib/metadata";

/** Static export needs every slug known at build time. */
export function generateStaticParams() {
  return guides.map((guide) => ({ slug: guide.slug }));
}

export const dynamicParams = false;

const find = (slug: string) => guides.find((guide) => guide.slug === slug);

export async function generateMetadata({ params }: PageProps<"/einvoice/guides/[slug]">) {
  const { slug } = await params;
  const guide = find(slug);
  if (!guide) return {};
  const metadata = pageMetadata(guide.meta, { absolute: true, canonical: `${routes.einvoice}guides/${guide.slug}/` });
  return { ...metadata, openGraph: { ...metadata.openGraph, type: "article", publishedTime: guide.published } };
}

/** An e-invoicing guide: a short article for one search (einvoice/SPEC.md §3A). */
export default async function GuidePage({ params }: PageProps<"/einvoice/guides/[slug]">) {
  const { slug } = await params;
  const guide = find(slug);
  if (!guide) notFound();

  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.meta.description,
    datePublished: guide.published,
    author: { "@type": "Organization", name: site.name },
    publisher: { "@type": "Organization", name: site.name },
    mainEntityOfPage: `${site.url}${routes.einvoice}guides/${guide.slug}/`,
  }).replace(/</g, "\\u003c");

  return (
    <main id="main" className="flex-1">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <Section spacing="none" className="relative overflow-hidden pt-14 pb-(--space-section-sm) sm:pt-20 lg:pt-24">
        <GradientField />
        <Container width="prose" className="relative">
          <Breadcrumb current={guide.crumb} path={`${routes.einvoice}guides/${guide.slug}/`} />
          <Heading level={1} size="3xl" className="mt-4 text-balance">
            {guide.title}
          </Heading>
          <Text tone="muted" size="sm" measure={false} className="mt-6 tabular-nums">
            <time dateTime={guide.published}>{longDate(guide.published)}</time>
          </Text>
          <Text size="lg" className="mt-6">
            {guide.lede}
          </Text>
        </Container>
      </Section>

      <Section spacing="sm">
        <Container width="prose">
          <article className="flex flex-col gap-12">
            {guide.sections.map((section) => (
              <section key={section.heading}>
                <Heading level={2} size="lg">
                  {section.heading}
                </Heading>
                {section.paragraphs.map((paragraph) => (
                  <Text key={paragraph} className="mt-4">
                    {paragraph}
                  </Text>
                ))}
                {section.list ? (
                  <ul className="mt-4 flex list-disc flex-col gap-2 pl-6 text-base text-fg marker:text-fg-muted">
                    {section.list.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}
          </article>
        </Container>
      </Section>

      <Block copy={{ heading: guideNextHeading }} tone="subtle" spacing="sm">
        <RelatedLinks items={guideNext} />
      </Block>

      <Callback tone="none" />
    </main>
  );
}
