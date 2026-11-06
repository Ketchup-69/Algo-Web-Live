import { ReadinessChecker } from "@/components/einvoice/ReadinessChecker";
import { Callback, ToolHero } from "@/components/einvoice/sections";
import { readinessHero, readinessMeta } from "@/content/einvoice";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(readinessMeta);

/** /einvoice/readiness: six questions, then deadlines, actions and penalties. */
export default function ReadinessPage() {
  return (
    <main id="main" className="flex-1">
      <ToolHero heading={readinessHero.heading} lede={readinessHero.lede}>
        <ReadinessChecker />
      </ToolHero>
      <Callback />
    </main>
  );
}
