import { createFileRoute } from "@tanstack/react-router";
import { loadListing } from "@/lib/market/listings";
import { SITE_ORIGIN } from "@/lib/market/schema";

function publicPhoto(photo: string) {
  if (photo.startsWith("https://")) return photo;
  if (photo.startsWith("http://")) return `https://${photo.slice(7)}`;
  if (photo.startsWith("/")) return `${SITE_ORIGIN}${photo}`;
  return "";
}

export const Route = createFileRoute("/share-photo")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const open = new URL(request.url).searchParams.get("open") ?? "";
        const row = open.includes(":") ? await loadListing({ data: open }).catch(() => null) : null;
        const photo = row?.car?.photos.find((item) => item.trim()) || row?.part?.photos.find((item) => item.trim()) || row?.service?.photos.find((item) => item.trim()) || "";
        const linked = publicPhoto(photo);
        if (linked) return Response.redirect(linked, 302);
        const match = photo.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/);
        if (!match) return new Response("Not found", { status: 404 });
        const bytes = Buffer.from(match[2].replace(/\s/g, ""), "base64");
        return new Response(bytes, {
          headers: {
            "content-type": match[1],
            "cache-control": "public, max-age=86400",
          },
        });
      },
    },
  },
});
