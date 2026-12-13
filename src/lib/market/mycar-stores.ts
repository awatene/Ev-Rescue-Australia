import type { Service } from "@/lib/market/types";

const NOTE =
  "EV battery health test at this store. About 20 minutes. You get a percentage score, plus notes on the cells and voltage.";

function store(slug: string, name: string, state: string, city: string, suburb: string): Service {
  return {
    id: `mycar-${slug.replaceAll("/", "-")}`,
    name: `mycar ${name}`,
    serviceType: "Battery",
    state,
    city,
    suburb,
    radiusKm: 50,
    note: NOTE,
    photos: ["/mycar-battery-test.jpg"],
    featured: false,
    phone: "13 13 28",
    email: "",
    website: `https://www.mycar.com.au/stores/${slug}`,
  };
}

/** mycar blocked the homepage visit, so these ads are not listed. */
export const MYCAR_BATTERY_STORES: Service[] = [];

export function withMycarStores(services: Service[]) {
  const premium = new Set(services.filter((item) => item.id.startsWith("mycar-") && item.featured).map((item) => item.id));
  const rest = services.filter((item) => !item.id.startsWith("mycar-"));
  return [...rest, ...MYCAR_BATTERY_STORES.map((item) => (premium.has(item.id) ? { ...item, featured: true } : item))];
}
