import type { Part } from "@/lib/market/types";

/** Second-hand EV and hybrid parts from wrecker websites. Phone, website and photos come from that listing. Preview only. */
export const LISTED_PARTS: Part[] = [
  {
    id: "listed-part-th-forester",
    title: "Subaru Forester hybrid high-voltage battery",
    make: "Subaru",
    model: "Forester Hybrid",
    year: "2022",
    state: "VIC",
    city: "Campbellfield",
    price: 2000,
    description:
      "Used high-voltage battery for a 2022 Subaru Forester Hybrid S SK. Tag 18055. Fits 2018–2025 Forester Hybrid S, FB20 2.0 petrol hybrid, CVT, AWD. Photo is the item on the T & H Wreckers listing. 78 Horne Street, Campbellfield.",
    photos: ["/listed-parts/th-forester-1.jpg"],
    featured: false,
    condition: "used",
    contactName: "T & H Wreckers",
    contactPhone: "(03) 9357 1435",
    website: "https://shop.thwreckers.com.au/products/part-6eeb44b9-9fc0-43d2-8ec2-d7cbe65f01f6",
  },
  {
    id: "listed-part-th-rav4",
    title: "Toyota RAV4 hybrid high-voltage battery",
    make: "Toyota",
    model: "RAV4 Hybrid",
    year: "2018",
    state: "VIC",
    city: "Campbellfield",
    price: 2200,
    description:
      "Used high-voltage HEV battery, under the rear seat, 244.8V. Tag 2121, stock 54. Fits 2018–2023 Toyota RAV4 XA50 hybrid, 2.5 petrol hybrid, AWD. Photo is the item on the T & H Wreckers listing. 78 Horne Street, Campbellfield.",
    photos: ["/listed-parts/th-rav4-1.jpg"],
    featured: false,
    condition: "used",
    contactName: "T & H Wreckers",
    contactPhone: "(03) 9357 1435",
    website: "https://shop.thwreckers.com.au/products/part-0ae6debb-8730-49ac-b9d7-4927ee199eb0",
  },
  {
    id: "listed-part-th-xtrail",
    title: "Nissan X-Trail e-Power high-voltage battery",
    make: "Nissan",
    model: "X-Trail e-Power",
    year: "2022",
    state: "VIC",
    city: "Campbellfield",
    price: 2270,
    description:
      "Used EV high-voltage battery from a Nissan X-Trail T33 e-Power, 27,149 km. Tag 32270, stock 335. Fits 2022–2026 X-Trail T33 e-Power, 1.5 petrol hybrid, automatic, AWD. Photos are from that T & H Wreckers listing. 78 Horne Street, Campbellfield.",
    photos: ["/listed-parts/th-xtrail-1.jpg", "/listed-parts/th-xtrail-2.jpg"],
    featured: false,
    condition: "used",
    contactName: "T & H Wreckers",
    contactPhone: "(03) 9357 1435",
    website: "https://shop.thwreckers.com.au/products/part-3778a8c9-e914-474b-97dc-29c7ae786e2d",
  },
  {
    id: "listed-part-cw-dolphin",
    title: "BYD Dolphin front electric drive motor",
    make: "BYD",
    model: "Dolphin",
    year: "2023",
    state: "VIC",
    city: "West Footscray",
    price: 3750,
    description:
      "Used front electric drive motor for a 2023 BYD Dolphin, 1st gen, 150kW, from 06/23. Donor odometer 25,119 km on the City Wreckers product page. Listed at $3,750 on their electric drive motor page. Photo is from that page. 397 Somerville Road, West Footscray.",
    photos: ["/listed-parts/cw-dolphin-1.jpg"],
    featured: false,
    condition: "used",
    contactName: "City Wreckers Melbourne",
    contactPhone: "(03) 9315 4000",
    website: "https://www.citywrecker.com.au/byd-dolphin-2023-electric-drive-motor",
  },
];

export function withListedParts<T extends { id: string }>(parts: T[]) {
  const rest = parts.filter((part) => !part.id.startsWith("listed-part-"));
  return [...LISTED_PARTS, ...rest];
}
