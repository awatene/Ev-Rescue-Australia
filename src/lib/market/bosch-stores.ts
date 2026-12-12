import type { Service } from "@/lib/market/types";

function workshop(
  slug: string,
  name: string,
  state: string,
  city: string,
  suburb: string,
  phone: string,
  website: string,
  photo = "/bosch/sign.jpg",
): Service {
  return {
    id: `bosch-${slug}`,
    name,
    serviceType: "Mechanical",
    state,
    city,
    suburb,
    radiusKm: 0,
    note: `${name} is a Bosch workshop in ${suburb}. They publicly advertise electric or hybrid vehicle servicing.`,
    photos: [photo],
    featured: false,
    phone,
    email: "",
    website,
  };
}

/** Workshops that publicly advertise Bosch EV or hybrid servicing. Preview only until approved. */
export const BOSCH_EV_WORKSHOPS: Service[] = [
  workshop(
    "west-end",
    "Bosch Service West End",
    "QLD",
    "Brisbane",
    "West End",
    "(07) 3180 2819",
    "https://www.boschservicebrisbane.com.au/locations/west-end-mechanic",
  ),
  workshop(
    "newstead",
    "Bosch Service Newstead",
    "QLD",
    "Brisbane",
    "Newstead",
    "(07) 3162 8122",
    "https://www.boschservicebrisbane.com.au/locations/newstead-mechanic",
  ),
  workshop(
    "bulimba",
    "Bosch Service Bulimba",
    "QLD",
    "Brisbane",
    "Bulimba",
    "(07) 3399 8161",
    "https://www.boschservicebrisbane.com.au/locations/bulimba",
  ),
  workshop(
    "milton",
    "Bosch Service Milton",
    "QLD",
    "Brisbane",
    "Milton",
    "(07) 3369 1374",
    "https://www.boschservicebrisbane.com.au/locations/milton-mechanic",
  ),
  workshop(
    "kedron",
    "Bosch Service Kedron",
    "QLD",
    "Brisbane",
    "Kedron",
    "(07) 3519 6360",
    "https://www.boschservicebrisbane.com.au/locations/kedron-mechanic",
  ),
  workshop(
    "ringwood",
    "Bosch Car Service Ringwood",
    "VIC",
    "Melbourne",
    "Ringwood",
    "(03) 9879 4559",
    "https://boschcarserviceringwood.com.au/our-services/electric-and-hybrid-vehicle-servicing/",
    "/bosch/ringwood.jpg",
  ),
  workshop(
    "brunswick",
    "Rob's Auto Elec's Brunswick",
    "VIC",
    "Melbourne",
    "Brunswick",
    "(03) 9077 3499",
    "https://ap.boschcarservice.com/au/en/workshops/brunswick/",
  ),
  workshop(
    "rosebery",
    "Auto Fix Auto Electricians Rosebery",
    "NSW",
    "Sydney",
    "Rosebery",
    "(02) 9662 7557",
    "https://autofixautoelectricians.com.au/hybrid-vehicles/",
  ),
  workshop(
    "balcatta",
    "Negus Auto Services Balcatta",
    "WA",
    "Perth",
    "Balcatta",
    "(08) 9240 2996",
    "https://www.negusautoservices.com.au/services/hybrid-electric-vehicles",
  ),
];

export function withBoschWorkshops(services: Service[]) {
  const premium = new Set(services.filter((item) => item.id.startsWith("bosch-") && item.featured).map((item) => item.id));
  const rest = services.filter((item) => !item.id.startsWith("bosch-"));
  return [...BOSCH_EV_WORKSHOPS.map((item) => (premium.has(item.id) ? { ...item, featured: true } : item)), ...rest];
}
