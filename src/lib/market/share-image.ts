import { LISTED_CARS } from "@/lib/market/listed-cars";
import { LISTED_PARTS } from "@/lib/market/listed-parts";
import { SITE_ORIGIN } from "@/lib/market/schema";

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

export async function storedSharePhoto(kind: string, id: string) {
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

function imageType(photo: string, fallback = "image/jpeg") {
  if (photo.endsWith(".png")) return "image/png";
  if (photo.endsWith(".webp")) return "image/webp";
  if (photo.endsWith(".jpg") || photo.endsWith(".jpeg")) return "image/jpeg";
  return fallback;
}

export async function shareImageResponse(kind: string, id: string) {
  const photo = id ? await storedSharePhoto(kind, id).catch(() => "") : "";
  if (photo.startsWith("/")) {
    try {
      const { readFile } = await import("node:fs/promises");
      const { join } = await import("node:path");
      const bytes = await readFile(join(process.cwd(), "public", photo));
      return new Response(bytes, {
        headers: {
          "content-type": imageType(photo),
          "cache-control": "public, max-age=86400",
        },
      });
    } catch {
      return Response.redirect(`${SITE_ORIGIN}${photo}`, 302);
    }
  }
  if (photo.startsWith("https://")) return Response.redirect(photo, 302);
  const match = photo.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) return new Response("Not found", { status: 404 });
  const bytes = Buffer.from(match[2].replace(/\s/g, ""), "base64");
  return new Response(bytes, {
    headers: {
      "content-type": match[1],
      "cache-control": "public, max-age=86400",
    },
  });
}
