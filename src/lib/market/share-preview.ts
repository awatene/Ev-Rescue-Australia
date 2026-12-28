import { money, placeLine, serviceHome, servicePlace } from "@/lib/market/data";
import { LISTED_CARS } from "@/lib/market/listed-cars";
import { LISTED_PARTS } from "@/lib/market/listed-parts";
import { loadListing } from "@/lib/market/listings";
import { SITE_ORIGIN } from "@/lib/market/schema";

export type ShareCard = {
  title: string;
  description: string;
  image: string;
  url: string;
};

function shareImage(kind: string, id: string, photos: string[]) {
  const photo = photos.find((item) => item.trim()) ?? "";
  if (!photo) return "";
  if (photo.startsWith("https://")) return photo;
  if (photo.startsWith("/")) return `${SITE_ORIGIN}${photo}`;
  return `${SITE_ORIGIN}/share-photo?open=${encodeURIComponent(`${kind}:${id}`)}`;
}

function clip(value: string) {
  return value.replace(/\s+/g, " ").trim().slice(0, 180);
}

export function shareHead(card: ShareCard | null, title: string) {
  if (!card) return { meta: [{ title }] };
  const image = card.image
    ? [
        { property: "og:image", content: card.image },
        { property: "og:image:alt", content: card.title },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:image", content: card.image },
      ]
    : [{ name: "twitter:card", content: "summary" }];
  return {
    meta: [
      { title: card.title },
      { name: "description", content: card.description },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "EV Rescue Australia" },
      { property: "og:title", content: card.title },
      { property: "og:description", content: card.description },
      { property: "og:url", content: card.url },
      ...image,
      { name: "twitter:title", content: card.title },
      { name: "twitter:description", content: card.description },
    ],
  };
}

export function shareCardLoader(open: string | undefined, kind: "car" | "part" | "service") {
  // Share tags are for the first server response. Waiting on them in the browser
  // holds up opening an ad.
  if (typeof window !== "undefined") return null;
  return shareCardFor(open, kind);
}

export async function shareCardFor(open: string | undefined, kind: "car" | "part" | "service"): Promise<ShareCard | null> {
  if (!open?.startsWith(`${kind}:`)) return null;
  const id = open.slice(kind.length + 1);
  if (!id) return null;
  try {
    if (kind === "car") {
      const listed = LISTED_CARS.find((car) => car.id === id);
      const car = listed ?? (await loadListing({ data: `car:${id}` }))?.car;
      if (!car) return null;
      return {
        title: `${car.year} ${car.make} ${car.model}`.trim(),
        description: clip([money(car.price), placeLine(car.city, car.state), car.note].filter(Boolean).join(" · ")),
        image: shareImage("car", car.id, car.photos),
        url: `${SITE_ORIGIN}/cars?open=${encodeURIComponent(`car:${car.id}`)}`,
      };
    }
    if (kind === "part") {
      const listed = LISTED_PARTS.find((part) => part.id === id);
      const part = listed ?? (await loadListing({ data: `part:${id}` }))?.part;
      if (!part) return null;
      return {
        title: part.title,
        description: clip([money(part.price), `${part.make} ${part.model}`.trim(), placeLine(part.city, part.state), part.description].filter(Boolean).join(" · ")),
        image: shareImage("part", part.id, part.photos),
        url: `${SITE_ORIGIN}/parts?open=${encodeURIComponent(`part:${part.id}`)}`,
      };
    }
    const service = (await loadListing({ data: `service:${id}` }))?.service;
    if (!service) return null;
    const path = serviceHome(service.serviceType);
    return {
      title: service.name,
      description: clip([servicePlace(service), service.note].filter(Boolean).join(" · ")),
      image: shareImage("service", service.id, service.photos),
      url: `${SITE_ORIGIN}${path}?open=${encodeURIComponent(`service:${service.id}`)}`,
    };
  } catch {
    return null;
  }
}
