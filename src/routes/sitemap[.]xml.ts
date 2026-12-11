import { createFileRoute } from "@tanstack/react-router";
import { listListings } from "@/lib/market/listings";
import { STATIC_SITEMAP, searchPaths, sitemapXml } from "@/lib/market/search-pages";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        let extra: string[] = [];
        try {
          extra = searchPaths(await listListings());
        } catch {
          extra = [];
        }
        return new Response(sitemapXml([...STATIC_SITEMAP, ...extra]), {
          headers: {
            "content-type": "application/xml; charset=utf-8",
            "cache-control": "public, max-age=300",
          },
        });
      },
    },
  },
});
