import { FreeCheck } from "@/components/einvoice/FreeCheck";
import { Callback, ToolHero } from "@/components/einvoice/sections";
import { freeCheckHero, freeCheckMeta, breadcrumb } from "@/content/einvoice";
import { routes } from "@/content/site";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(freeCheckMeta, { absolute: true, canonical: routes.einvoiceFreeCheck });

/** /einvoice/free-check: the invoice data check, run in the browser. */
export default function FreeCheckPage() {
  return (
    <main id="main" className="flex-1">
      <ToolHero crumb={breadcrumb.freeCheck} path={routes.einvoiceFreeCheck} heading={freeCheckHero.heading} lede={freeCheckHero.lede}>
        <FreeCheck />
      </ToolHero>
      <Callback />
    </main>
  );
}
