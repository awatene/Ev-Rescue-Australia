import suburbs from "@/lib/market/suburbs.json";

type SuburbRow = [string, number, number];
type SuburbData = Record<string, Record<string, SuburbRow[]>>;

const DATA = suburbs as SuburbData;

const CITY_ALIASES: Record<string, string> = {
  "central coast": "Central Coast (NSW)",
  geelong: "Greater Geelong",
  bendigo: "Greater Bendigo",
};

const CAPITALS: Record<string, string> = {
  QLD: "Brisbane",
  NSW: "Sydney",
  VIC: "Melbourne",
  SA: "Adelaide",
  WA: "Perth",
  TAS: "Hobart",
  ACT: "Canberra",
  NT: "Darwin",
};

const centres = new Map<string, { lat: number; lng: number } | null>();

function cityRows(state: string, city: string) {
  const cities = DATA[state];
  if (!cities || !city) return null;
  if (cities[city]) return cities[city];
  const alias = CITY_ALIASES[city.trim().toLowerCase()];
  if (alias && cities[alias]) return cities[alias];
  const found = Object.entries(cities).find(([name]) => name.toLowerCase() === city.trim().toLowerCase());
  return found ? found[1] : null;
}

function cityCentre(state: string, city: string) {
  const id = `${state}|${city.trim().toLowerCase()}`;
  if (centres.has(id)) return centres.get(id) ?? null;
  const rows = cityRows(state, city);
  if (!rows?.length) {
    centres.set(id, null);
    return null;
  }
  const point = {
    lat: rows.reduce((sum, row) => sum + row[1], 0) / rows.length,
    lng: rows.reduce((sum, row) => sum + row[2], 0) / rows.length,
  };
  centres.set(id, point);
  return point;
}

function placePoint(state: string, city?: string) {
  const namedCity = city && city !== "All Cities" ? city : "";
  if (namedCity) {
    if (state && state !== "All States" && state !== "Australia Wide") {
      const point = cityCentre(state, namedCity);
      if (point) return point;
    } else {
      for (const name of Object.keys(DATA)) {
        const point = cityCentre(name, namedCity);
        if (point) return point;
      }
    }
  }
  if (!state || state === "All States" || state === "Australia Wide") return null;
  const capital = CAPITALS[state];
  return capital ? cityCentre(state, capital) : null;
}

function haversineKm(from: { lat: number; lng: number }, to: { lat: number; lng: number }) {
  const radius = 6371;
  const lat = ((to.lat - from.lat) * Math.PI) / 180;
  const lng = ((to.lng - from.lng) * Math.PI) / 180;
  const a =
    Math.sin(lat / 2) ** 2 +
    Math.cos((from.lat * Math.PI) / 180) * Math.cos((to.lat * Math.PI) / 180) * Math.sin(lng / 2) ** 2;
  return 2 * radius * Math.asin(Math.sqrt(a));
}

/** Kilometres between two places. A state with no city is measured from its capital. */
export function kilometresBetween(from: { state: string; city?: string }, to: { state: string; city?: string }) {
  const start = placePoint(from.state, from.city);
  const end = placePoint(to.state, to.city);
  if (!start || !end) return null;
  return Math.round(haversineKm(start, end));
}
