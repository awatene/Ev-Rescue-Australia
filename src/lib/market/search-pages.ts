import { isEbikeCar, isPublicAd, STATES } from "./data.ts";
import type { Car, Part, Service } from "./types.ts";

export type ListingRows = { cars: Car[]; parts: Part[]; services: Service[] };

export type VehicleQuery = { make?: string; model?: string; state?: string };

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

export function parseVehiclePath(splat: string): VehicleQuery | null {
  const parts = splat
    .split("/")
    .filter(Boolean)
    .map((part) => slugify(decodeURIComponent(part)));
  if (parts.some((part) => !part)) return null;
  if (parts.length === 1) {
    if (isStateSlug(parts[0])) return { state: parts[0] };
    return { make: parts[0] };
  }
  if (parts.length === 2) {
    if (isStateSlug(parts[1])) return { make: parts[0], state: parts[1] };
    if (isStateSlug(parts[0])) return null;
    return { make: parts[0], model: parts[1] };
  }
  if (parts.length === 3 && !isStateSlug(parts[0]) && !isStateSlug(parts[1]) && isStateSlug(parts[2])) {
    return { make: parts[0], model: parts[1], state: parts[2] };
  }
  return null;
}

export function parseStatePath(splat: string) {
  const parts = splat.split("/").filter(Boolean);
  if (parts.length !== 1) return null;
  const state = slugify(decodeURIComponent(parts[0]));
  return isStateSlug(state) ? state : null;
}

function vehiclePaths(base: string, item: { make: string; model: string; state: string }, withModel: boolean) {
  const make = slugify(item.make);
  const model = slugify(item.model);
  const state = slugify(item.state);
  const paths: string[] = [];
  if (state && isStateSlug(state)) paths.push(`${base}/${state}`);
  if (!make || isStateSlug(make)) return paths;
  paths.push(`${base}/${make}`);
  if (state) paths.push(`${base}/${make}/${state}`);
  if (withModel && model && !isStateSlug(model)) {
    paths.push(`${base}/${make}/${model}`);
    if (state) paths.push(`${base}/${make}/${model}/${state}`);
  }
  return paths;
}

export function searchPaths(rows: ListingRows) {
  const paths = new Set<string>();
  for (const car of rows.cars) {
    if (!isPublicAd(car)) continue;
    const base = isEbikeCar(car) ? "/ebikes" : "/cars";
    const withModel = !isEbikeCar(car) || !["ebike", "e-bike", "other-model"].includes(slugify(car.model));
    for (const path of vehiclePaths(base, car, withModel)) paths.add(path);
  }
  for (const part of rows.parts) {
    if (!isPublicAd(part) || !part.make || !part.model || !part.state) continue;
    for (const path of vehiclePaths("/parts", part, true)) paths.add(path);
  }
  for (const service of rows.services) {
    if (!isPublicAd(service)) continue;
    const state = slugify(service.state);
    if (isStateSlug(state)) paths.add(`/workshops/${state}`);
  }
  return [...paths].sort();
}

export function filterCars(cars: Car[], query: VehicleQuery, ebike: boolean) {
  return cars.filter((car) => {
    if (!isPublicAd(car) || isEbikeCar(car) !== ebike) return false;
    if (query.make && slugify(car.make) !== query.make) return false;
    if (query.model && slugify(car.model) !== query.model) return false;
    if (query.state && slugify(car.state) !== query.state) return false;
    return true;
  });
}

export function filterParts(parts: Part[], query: VehicleQuery) {
  return parts.filter((part) => {
    if (!isPublicAd(part)) return false;
    if (query.make && slugify(part.make) !== query.make) return false;
    if (query.model && slugify(part.model) !== query.model) return false;
    if (query.state && slugify(part.state) !== query.state) return false;
    return true;
  });
}

export function filterServices(services: Service[], state: string) {
  return services.filter((service) => isPublicAd(service) && slugify(service.state) === state);
}

export function carTitle(query: VehicleQuery, cars: Car[]) {
  const make = (query.make && cars[0]?.make) || words(query.make);
  const model = (query.model && cars[0]?.model) || words(query.model);
  const state = stateLabel(query.state || cars[0]?.state);
  if (query.make && query.model && query.state) return `Used ${make} ${model} for sale in ${state}`;
  if (query.make && query.model) return `Used ${make} ${model} for sale in Australia`;
  if (query.make && query.state) return `Used ${make} electric and hybrid vehicles for sale in ${state}`;
  if (query.make) return `Used ${make} electric and hybrid vehicles for sale in Australia`;
  return `Used electric and hybrid vehicles for sale in ${state}`;
}

export function partTitle(query: VehicleQuery, parts: Part[]) {
  const make = (query.make && parts[0]?.make) || words(query.make);
  const model = (query.model && parts[0]?.model) || words(query.model);
  const state = stateLabel(query.state || parts[0]?.state);
  if (query.make && query.model && query.state) return `Used ${make} ${model} parts and batteries in ${state}`;
  if (query.make && query.model) return `Used ${make} ${model} parts and batteries`;
  if (query.make && query.state) return `Used ${make} EV parts and batteries in ${state}`;
  if (query.make) return `Used ${make} EV parts and batteries`;
  return `Used EV parts and batteries in ${state}`;
}

export function ebikeTitle(query: VehicleQuery, bikes: Car[]) {
  const make = (query.make && bikes[0]?.make) || words(query.make);
  const model = (query.model && bikes[0]?.model) || words(query.model);
  const state = stateLabel(query.state || bikes[0]?.state);
  const name = query.model ? `${make} ${model}` : make;
  if (query.make && query.state) return `New and used ${name} E-Bike for sale in ${state}`;
  if (query.make) return `New and used ${name} E-Bike for sale in Australia`;
  return `New and used E-Bike for sale in ${state}`;
}

export function workshopTitle(state: string) {
  return `EV and Hybrid mechanics and workshops in ${stateLabel(state)}`;
}

export function sitemapXml(paths: string[]) {
  const urls = paths
    .map((path) => `  <url><loc>https://www.ev-rescue-au.com.au${path === "/" ? "/" : path}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export const STATIC_SITEMAP = ["/", "/cars", "/parts", "/workshops", "/ebikes", "/terms", "/contact", "/data-deletion"];
