import { SITE_EMAIL } from "./data.ts";
import type { Car, Part, Service } from "./types.ts";

export const SITE_ORIGIN = "https://www.ev-rescue-au.com.au";

function publicImage(photo?: string) {
  if (!photo || photo.startsWith("data:")) return undefined;
  if (photo.startsWith("https://")) return photo;
  if (photo.startsWith("/")) return `${SITE_ORIGIN}${photo}`;
  return undefined;
}

function adUrl(path: string, open: string) {
  return `${SITE_ORIGIN}${path}?open=${encodeURIComponent(open)}`;
}

export function organizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "EV Rescue Australia",
    url: SITE_ORIGIN,
    email: SITE_EMAIL,
    description: "EV and Hybrid marketplace",
    logo: `${SITE_ORIGIN}/logo.png`,
  };
}

export function faqSchema(questions: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: questions.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

export function carListSchema(title: string, cars: Car[], path: "/cars" | "/ebikes") {
  if (cars.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: title,
    itemListElement: cars.map((car, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: adUrl(path, `car:${car.id}`),
      item: {
        "@type": "Car",
        name: `${car.year} ${car.make} ${car.model}`,
        brand: car.make,
        model: car.model,
        vehicleModelDate: String(car.year),
        itemCondition: "https://schema.org/UsedCondition",
        ...(publicImage(car.photos[0]) ? { image: publicImage(car.photos[0]) } : {}),
        offers: {
          "@type": "Offer",
          priceCurrency: "AUD",
          price: car.price,
          availability: "https://schema.org/InStock",
          url: adUrl(path, `car:${car.id}`),
        },
      },
    })),
  };
}

export function partListSchema(title: string, parts: Part[]) {
  if (parts.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: title,
    itemListElement: parts.map((part, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: adUrl("/parts", `part:${part.id}`),
      item: {
        "@type": "Product",
        name: part.title,
        brand: part.make,
        model: part.model,
        itemCondition: "https://schema.org/UsedCondition",
        ...(publicImage(part.photos[0]) ? { image: publicImage(part.photos[0]) } : {}),
        offers: {
          "@type": "Offer",
          priceCurrency: "AUD",
          price: part.price,
          availability: "https://schema.org/InStock",
          url: adUrl("/parts", `part:${part.id}`),
        },
      },
    })),
  };
}

export function workshopListSchema(title: string, services: Service[]) {
  if (services.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: title,
    itemListElement: services.map((service, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: adUrl("/workshops", `service:${service.id}`),
      item: {
        "@type": "AutoRepair",
        name: service.name,
        description: service.serviceType,
        ...(publicImage(service.photos[0]) ? { image: publicImage(service.photos[0]) } : {}),
        address: {
          "@type": "PostalAddress",
          addressLocality: service.city,
          addressRegion: service.state,
          addressCountry: "AU",
        },
      },
    })),
  };
}
