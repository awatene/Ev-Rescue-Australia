import type { Service } from "@/lib/market/types";
import { ALL_CITIES, ALL_SUBURBS, AUSTRALIA_WIDE } from "@/lib/market/data";

export const EXPLOREN: Service = {
  id: "exploren",
  name: "Exploren",
  serviceType: "Charger",
  state: AUSTRALIA_WIDE,
  city: ALL_CITIES,
  suburb: ALL_SUBURBS,
  radiusKm: 0,
  note: "Public EV charging network run by EVSE. Chargers at shopping centres and on the road across Australia. Pay in the Exploren app.",
  photos: ["/exploren.jpg"],
  featured: false,
  phone: "1300 406 210",
  email: "help@evse.com.au",
  website: "https://evse.com.au",
};

export function withExploren(services: Service[]) {
  const rest = services.filter((item) => item.id !== EXPLOREN.id);
  return [EXPLOREN, ...rest];
}
