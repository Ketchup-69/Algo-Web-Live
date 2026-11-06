import type { MetadataRoute } from "next";
import { indexable, site } from "@/content/site";

/** Static export: emitted once at build time as /robots.txt. */
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  const base = site.url.replace(/\/$/, "");
  return {
    // Crawlers are blocked everywhere except the build for the real domain.
    rules: indexable ? { userAgent: "*", allow: "/" } : { userAgent: "*", disallow: "/" },
    sitemap: `${base}/sitemap.xml`,
  };
}
