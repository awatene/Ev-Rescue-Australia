import { ALL_CITIES, CITIES, isEbikeCar, isNationwide, isPublicAd, STATES } from "./data.ts";
import type { Car, Part, Service } from "./types.ts";

export type ListingRows = { cars: Car[]; parts: Part[]; services: Service[] };

export type VehicleQuery = { make?: string; model?: string; state?: string; city?: string; writeoff?: boolean };

const WRITEOFF_SLUG = "repaired-write-off";

const STATE_LABEL: Record<string, string> = {
  qld: "Queensland",
  nsw: "New South Wales",
  vic: "Victoria",
  sa: "South Australia",
  wa: "Western Australia",
  tas: "Tasmania",
  act: "ACT",
  nt: "Northern Territory",
};

const STATE_SLUGS = new Set(STATES.map((state) => state.toLowerCase()));

export function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function isStateSlug(value: string) {
  return STATE_SLUGS.has(value.toLowerCase());
}

export function knownCitySlugs() {
  return new Set(Object.values(CITIES).flat().map((city) => slugify(city)));
}

export function citySlugSet(rows: ListingRows) {
  const cities = knownCitySlugs();
  for (const car of rows.cars) if (car.city) cities.add(slugify(car.city));
  for (const part of rows.parts) if (part.city) cities.add(slugify(part.city));
  for (const service of rows.services) if (service.city) cities.add(slugify(service.city));
  return cities;
}

function words(slug?: string) {
  if (!slug) return "";
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function stateLabel(value?: string) {
  if (!value) return "";
  return STATE_LABEL[value.toLowerCase()] || value.toUpperCase();
}

function modelFamily(model: string) {
  const slug = slugify(model);
  if (slug === "model-y" || slug.startsWith("model-y-")) return "model-y";
  return "";
}

function modelMatches(carModel: string, queryModel: string) {
  const model = slugify(carModel);
  if (model === queryModel) return true;
  return queryModel === "model-y" && modelFamily(model) === "model-y";
}

function isCitySlug(value: string, cities: Set<string>) {
  return cities.has(value) && !isStateSlug(value);
}

export function parseVehiclePath(splat: string, cities: Set<string> = knownCitySlugs()): VehicleQuery | null {
  const parts = splat
    .split("/")
    .filter(Boolean)
    .map((part) => slugify(decodeURIComponent(part)));
  if (parts.some((part) => !part)) return null;
  if (parts[0] === WRITEOFF_SLUG) {
    if (parts.length === 1) return { writeoff: true };
    if (parts.length === 2 && isStateSlug(parts[1])) return { writeoff: true, state: parts[1] };
    if (parts.length === 2 && isCitySlug(parts[1], cities)) return { writeoff: true, city: parts[1] };
    return null;
  }
  if (parts.length === 1) {
    if (isStateSlug(parts[0])) return { state: parts[0] };
    if (isCitySlug(parts[0], cities)) return { city: parts[0] };
    return { make: parts[0] };
  }
  if (parts.length === 2) {
    if (isStateSlug(parts[1])) return { make: parts[0], state: parts[1] };
    if (isCitySlug(parts[1], cities)) return { make: parts[0], city: parts[1] };
    if (isStateSlug(parts[0])) return null;
    return { make: parts[0], model: parts[1] };
  }
  if (parts.length === 3 && !isStateSlug(parts[0]) && !isStateSlug(parts[1])) {
    if (isStateSlug(parts[2])) return { make: parts[0], model: parts[1], state: parts[2] };
    if (isCitySlug(parts[2], cities)) return { make: parts[0], model: parts[1], city: parts[2] };
  }
  return null;
}

export function parseStatePath(splat: string) {
  const place = parseWorkshopPath(splat);
  return place?.state ?? null;
}

export function parseWorkshopPath(splat: string, cities: Set<string> = knownCitySlugs()) {
  const parts = splat.split("/").filter(Boolean);
  if (parts.length !== 1) return null;
  const place = slugify(decodeURIComponent(parts[0]));
  if (isStateSlug(place)) return { state: place };
  if (isCitySlug(place, cities)) return { city: place };
  return null;
}

function vehiclePaths(base: string, item: { make: string; model: string; state: string; city?: string }, withModel: boolean) {
  const make = slugify(item.make);
  const model = slugify(item.model);
  const state = isNationwide(item.state) ? "" : slugify(item.state);
  const city = !item.city || item.city === ALL_CITIES ? "" : slugify(item.city);
  const paths: string[] = [];
  if (state && isStateSlug(state)) paths.push(`${base}/${state}`);
  if (city && !isStateSlug(city) && city !== make) paths.push(`${base}/${city}`);
  if (!make || isStateSlug(make)) return paths;
  paths.push(`${base}/${make}`);
  if (state) paths.push(`${base}/${make}/${state}`);
  if (city && city !== make && city !== model) paths.push(`${base}/${make}/${city}`);
  if (withModel && model && !isStateSlug(model)) {
    const models = modelFamily(model) && modelFamily(model) !== model ? [modelFamily(model), model] : [model];
    for (const slug of models) {
      paths.push(`${base}/${make}/${slug}`);
      if (state) paths.push(`${base}/${make}/${slug}/${state}`);
      if (city && city !== slug) paths.push(`${base}/${make}/${slug}/${city}`);
    }
  }
  return paths;
}

export function searchPaths(rows: ListingRows) {
  const paths = new Set<string>();
  for (const car of rows.cars) {
    if (!isPublicAd(car)) continue;
    if (!isPublicAd(car) || isEbikeCar(car)) continue;
    for (const path of vehiclePaths("/cars", car, true)) paths.add(path);
    if (!isEbikeCar(car) && car.writeoff) {
      paths.add(`/cars/${WRITEOFF_SLUG}`);
      const state = isNationwide(car.state) ? "" : slugify(car.state);
      const city = car.city === ALL_CITIES ? "" : slugify(car.city);
      if (isStateSlug(state)) paths.add(`/cars/${WRITEOFF_SLUG}/${state}`);
      if (city && !isStateSlug(city)) paths.add(`/cars/${WRITEOFF_SLUG}/${city}`);
    }
  }
  for (const part of rows.parts) {
    if (!isPublicAd(part) || !part.make || !part.model || !part.state) continue;
    for (const path of vehiclePaths("/parts", part, true)) paths.add(path);
  }
  for (const service of rows.services) {
    if (!isPublicAd(service) || service.serviceType === "Charger" || service.serviceType === "Battery") continue;
    const state = isNationwide(service.state) ? "" : slugify(service.state);
    const city = service.city === ALL_CITIES ? "" : slugify(service.city);
    if (isStateSlug(state)) paths.add(`/workshops/${state}`);
    if (city && !isStateSlug(city)) paths.add(`/workshops/${city}`);
  }
  return [...paths].sort();
}

export function filterCars(cars: Car[], query: VehicleQuery, ebike: boolean) {
  return cars.filter((car) => {
    if (!isPublicAd(car) || isEbikeCar(car) !== ebike) return false;
    if (query.writeoff && !car.writeoff) return false;
    if (query.make && slugify(car.make) !== query.make) return false;
    if (query.model && !modelMatches(car.model, query.model)) return false;
    if (query.state && slugify(car.state) !== query.state && !isNationwide(car.state)) return false;
    if (query.city && slugify(car.city) !== query.city && car.city !== ALL_CITIES) return false;
    return true;
  });
}

export function filterParts(parts: Part[], query: VehicleQuery) {
  return parts.filter((part) => {
    if (!isPublicAd(part)) return false;
    if (query.make && slugify(part.make) !== query.make) return false;
    if (query.model && slugify(part.model) !== query.model) return false;
    if (query.state && slugify(part.state) !== query.state && !isNationwide(part.state)) return false;
    if (query.city && slugify(part.city) !== query.city && part.city !== ALL_CITIES) return false;
    return true;
  });
}

export function filterServices(services: Service[], place: { state?: string; city?: string }) {
  return services.filter((service) => {
    if (!isPublicAd(service)) return false;
    if (place.state && slugify(service.state) !== place.state && !isNationwide(service.state)) return false;
    if (place.city && slugify(service.city) !== place.city && service.city !== ALL_CITIES) return false;
    return true;
  });
}

function cityName(slug: string | undefined, listed?: string) {
  if (!slug) return "";
  if (listed && slugify(listed) === slug) return listed;
  return words(slug);
}

export function carTitle(query: VehicleQuery, cars: Car[]) {
  const make = (query.make && cars[0]?.make) || words(query.make);
  const model = (query.model && cars[0]?.model) || words(query.model);
  const place = query.city ? cityName(query.city, cars[0]?.city) : stateLabel(query.state);
  if (query.make === "tesla" && modelFamily(query.model || "")) {
    return `Tesla Model Y for sale in ${place || "Australia"}`;
  }
  if (query.writeoff) {
    return `Repaired write-off electric and hybrid vehicles for sale in ${place || "Australia"}`;
  }
  if (query.make && query.model && place) return `Used ${make} ${model} for sale in ${place}`;
  if (query.make && query.model) return `Used ${make} ${model} for sale in Australia`;
  if (query.make && place) return `Used ${make} electric and hybrid vehicles for sale in ${place}`;
  if (query.make) return `Used ${make} electric and hybrid vehicles for sale in Australia`;
  return `Used electric and hybrid vehicles for sale in ${place}`;
}

export function carDescription(query: VehicleQuery, cars: Car[]) {
  if (query.make === "tesla" && modelFamily(query.model || "") && cars[0]) {
    const car = cars[0];
    return `${car.year} Tesla Model Y for sale in ${car.city || "Australia"}. ${car.km.toLocaleString("en-AU")} km, $${car.price.toLocaleString("en-AU")}. Used Tesla Model Y in Australia.`;
  }
  return "";
}

export function partDescription(query: VehicleQuery, parts: Part[]) {
  const make = (query.make && parts[0]?.make) || words(query.make);
  if (query.make === "tesla") {
    return "Used Tesla parts in Australia. Batteries, electric motors and panels from wreckers, for Model 3, Model Y, Model S and Model X.";
  }
  if (make) return `Used ${make} parts and batteries in Australia from wreckers.`;
  return "Used electric and hybrid parts and batteries from Australian wreckers.";
}

export function partTitle(query: VehicleQuery, parts: Part[]) {
  const make = (query.make && parts[0]?.make) || words(query.make);
  const model = (query.model && parts[0]?.model) || words(query.model);
  const place = query.city ? cityName(query.city, parts[0]?.city) : stateLabel(query.state);
  if (query.make && query.model && place) return `${make} ${model} parts in ${place}`;
  if (query.make && query.model) return `${make} ${model} parts`;
  if (query.make && place) return `${make} parts in ${place}`;
  if (query.make) return `${make} parts`;
  return `Used EV parts and batteries in ${place}`;
}

export function workshopTitle(place: { state?: string; city?: string }, services: Service[] = []) {
  if (place.city) return `EV and Hybrid mechanics and workshops in ${cityName(place.city, services[0]?.city)}`;
  return `EV and Hybrid mechanics and workshops in ${stateLabel(place.state)}`;
}

export function sitemapXml(paths: string[]) {
  const urls = paths
    .map((path) => `  <url><loc>https://www.ev-rescue-au.com.au${path === "/" ? "/" : path}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export const STATIC_SITEMAP = ["/", "/cars", "/parts", "/workshops", "/chargers", "/battery-inspection", "/faq", "/terms", "/contact", "/data-deletion"];
