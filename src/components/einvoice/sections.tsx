import type { ReactNode } from "react";
import { Block } from "@/components/blocks";
import { Container, GradientField, Heading, Link, Section, Text } from "@/components/ui";
import { BookDemo } from "@/components/sections/BookDemo";
import { HubSpotContactForm } from "@/components/sections/HubSpotContactForm";
import { breadcrumb, callback, callbackEmbed } from "@/content/einvoice";
import { routes, site } from "@/content/site";

/**
 * Where this page sits: Home, E-invoicing, then the page itself (not a link).
 * Also given to search engines as a BreadcrumbList.
 */
export function Breadcrumb({ current, path, className }: { current: string; path: string; className?: string }) {
  const trail = [breadcrumb.home, breadcrumb.section];
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [...trail, { label: current, href: path }].map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.label,
      item: `${site.url}${crumb.href}`,
    })),
  }).replace(/</g, "\\u003c");

  return (
    <nav aria-label={breadcrumb.label} className={className}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <ol className="flex flex-wrap items-center gap-x-2 text-base">
        {trail.map((crumb) => (
          <li key={crumb.href} className="flex items-center gap-x-2">
            <Link href={crumb.href} className="inline-flex min-h-11 items-center">
              {crumb.label}
            </Link>
            <span aria-hidden="true" className="text-fg-muted">
              /
            </span>
          </li>
        ))}
        <li aria-current="page" className="inline-flex min-h-11 items-center text-fg-muted">
          {current}
        </li>
      </ol>
    </nav>
  );
}

/** The opening of a tool page: breadcrumb, its one h1, a lede, and the tool under it. */
export function ToolHero({
  heading,
  lede,
  crumb,
  path,
  children,
}: {
  heading: string;
  lede: string;
  /** This page's name in the breadcrumb. */
  crumb: string;
  /** This page's address, for the breadcrumb's structured data. */
  path: string;
  children: ReactNode;
}) {
  return (
    <Section spacing="none" className="relative overflow-hidden pt-14 pb-(--space-section-md) sm:pt-20 lg:pt-24">
      <GradientField />
      <Container width="wide" className="relative">
        <Breadcrumb current={crumb} path={path} />
        <Heading level={1} size="3xl" className="mt-4 max-w-none text-balance lg:whitespace-nowrap">
          {heading}
        </Heading>
        <Text tone="muted" size="lg" className="mt-8 max-w-[60ch]">
          {lede}
        </Text>
        <div className="mt-12">{children}</div>
      </Container>
    </Section>
  );
}

/**
 * The callback form, at `#callback` on every e-invoicing page: the CRM's
 * e-invoicing form, with Book a demo beside it (einvoice/SPEC.md §3A).
 */
export function Callback({ tone = "subtle" }: { tone?: "subtle" | "none" }) {
  return (
    <Block copy={callback} tone={tone}>
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex flex-col items-start gap-5">
          <BookDemo variant="secondary" size="lg" />
          <Link href={routes.privacy} className="text-base">
            {callback.privacy}
          </Link>
        </div>
        <HubSpotContactForm embed={callbackEmbed} className="lg:justify-self-end" />
      </div>
    </Block>
  );
}
