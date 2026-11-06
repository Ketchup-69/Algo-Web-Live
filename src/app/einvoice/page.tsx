import { Block, CtaBand, ItemGrid, Note, PageHero, RelatedLinks, Steps } from "@/components/blocks";
import { Callback } from "@/components/einvoice/sections";
import {
  einvoiceAudience,
  einvoiceClosing,
  einvoiceHero,
  einvoiceMeta,
  einvoiceScope,
  einvoiceService,
  einvoiceSteps,
  einvoiceTools,
} from "@/content/einvoice";
import { routes, site } from "@/content/site";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(einvoiceMeta);

const jsonLd = () =>
  JSON.stringify({
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    name: site.name,
    description: einvoiceMeta.description,
    url: `${site.url}${routes.einvoice}`,
    email: site.email.sales,
    serviceType: einvoiceService.serviceType,
    areaServed: einvoiceService.areaServed,
  }).replace(/</g, "\\u003c");

/**
 * /einvoice: the e-invoicing readiness service (einvoice/SPEC.md §3A). The
 * promise, the three steps, who it is for, the free tools, then the callback
 * form.
 */
export default function EinvoicePage() {
  return (
    <main id="main" className="flex-1">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd() }} />
      <PageHero copy={einvoiceHero} />

      <Block copy={einvoiceSteps} tone="subtle">
        <Steps items={einvoiceSteps.items} columns={3} />
      </Block>

      <Block copy={einvoiceAudience}>
        <ItemGrid items={einvoiceAudience.items} variant="cards" />
      </Block>

      <Block copy={einvoiceTools} tone="subtle">
        <RelatedLinks items={einvoiceTools.items} />
        <Note className="mt-12 border-l-2 border-fg pl-5 text-base text-fg">{einvoiceScope}</Note>
      </Block>

      <Callback tone="none" />

      <CtaBand copy={einvoiceClosing} />
    </main>
  );
}
