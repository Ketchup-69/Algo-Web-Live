import { ReadinessChecker } from "@/components/einvoice/ReadinessChecker";
import { Callback, ToolHero } from "@/components/einvoice/sections";
import { readinessHero, readinessMeta, breadcrumb } from "@/content/einvoice";
import { routes } from "@/content/site";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(readinessMeta, { absolute: true, canonical: routes.einvoiceReadiness });

/** /einvoice/readiness: six questions, then deadlines, actions and penalties. */
export default function ReadinessPage() {
  return (
    <main id="main" className="flex-1">
      <ToolHero crumb={breadcrumb.readiness} path={routes.einvoiceReadiness} heading={readinessHero.heading} lede={readinessHero.lede}>
        <ReadinessChecker />
      </ToolHero>
      <Callback />
    </main>
  );
}
