import { FreeCheck } from "@/components/einvoice/FreeCheck";
import { Callback, ToolHero } from "@/components/einvoice/sections";
import { freeCheckHero, freeCheckMeta } from "@/content/einvoice";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(freeCheckMeta);

/** /einvoice/free-check: the invoice data check, run in the browser. */
export default function FreeCheckPage() {
  return (
    <main id="main" className="flex-1">
      <ToolHero heading={freeCheckHero.heading} lede={freeCheckHero.lede}>
        <FreeCheck />
      </ToolHero>
      <Callback />
    </main>
  );
}
