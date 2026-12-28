import { createFileRoute } from "@tanstack/react-router";
import { LISTED_CARS } from "@/lib/market/listed-cars";
import { LISTED_PARTS } from "@/lib/market/listed-parts";
import { SITE_ORIGIN } from "@/lib/market/schema";

function publicPhoto(photo: string) {
  if (photo.startsWith("https://")) return photo;
  if (photo.startsWith("http://")) return `https://${photo.slice(7)}`;
  if (photo.startsWith("/")) return `${SITE_ORIGIN}${photo}`;
  return "";
}

function firstPhoto(value: unknown) {
  const list = Array.isArray(value) ? value : typeof value === "string" ? safeJson(value) : [];
  return list.map((item) => String(item)).find((item) => item.trim()) ?? "";
}

function safeJson(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function storedPhoto(kind: string, id: string) {
  if (kind === "car") {
    const listed = LISTED_CARS.find((car) => car.id === id)?.photos.find((photo) => photo.trim());
    if (listed) return listed;
  }
  if (kind === "part") {
    const listed = LISTED_PARTS.find((part) => part.id === id)?.photos.find((photo) => photo.trim());
    if (listed) return listed;
  }
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  if (kind === "part") {
    const rows = await sql<Record<string, unknown>>`select photos from parts where id = ${id} limit 1`;
    return firstPhoto(rows[0]?.photos);
  }
  if (kind === "service") {
    const rows = await sql<Record<string, unknown>>`select photos from services where id = ${id} limit 1`;
    return firstPhoto(rows[0]?.photos);
  }
  const rows = await sql<Record<string, unknown>>`select photos from cars where id = ${id} limit 1`;
  return firstPhoto(rows[0]?.photos);
}

export const Route = createFileRoute("/share-photo")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const open = new URL(request.url).searchParams.get("open") ?? "";
        const split = open.indexOf(":");
        const kind = split > 0 ? open.slice(0, split) : "";
        const id = split > 0 ? open.slice(split + 1) : "";
        const photo = id ? await storedPhoto(kind, id).catch(() => "") : "";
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
