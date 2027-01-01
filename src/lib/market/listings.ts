import { createServerFn } from "@tanstack/react-start";
import { adReview } from "@/lib/market/data";
import { withListedParts } from "@/lib/market/listed-parts";
import type { Car, Part, Service, ServiceType, Specs } from "@/lib/market/types";

type ListingRows = { cars: Car[]; parts: Part[]; services: Service[] };

function reviewValue(review: string | undefined) {
  return review === "pending" || review === "rejected" || review === "paused" ? review : "live";
}

function text(value: unknown, max = 200) {
  return String(value ?? "").trim().slice(0, max);
}

function photosOf(value: unknown) {
  const list = Array.isArray(value) ? value : [];
  return list.map((item) => String(item)).filter((item) => item.startsWith("data:image") || item.startsWith("https://") || item.startsWith("/")).slice(0, 10);
}

async function photosToStore(value: unknown) {
  const list = photosOf(value);
  try {
    const { slimPhotoList } = await import("./photo-size.server");
    const slim = slimPhotoList(list);
    return JSON.stringify(slim.length ? slim : list);
  } catch {
    return JSON.stringify(list);
  }
}

function stillFeatured(row: Record<string, unknown>) {
  if (!row.featured) return false;
  if (row.featured_until == null) return true;
  const until = new Date(String(row.featured_until)).getTime();
  return Number.isFinite(until) && until > Date.now();
}
function jsonValue(value: unknown) {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") return value;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return [];
    }
  }
  return [];
}

function carFrom(row: Record<string, unknown>): Car {
  const specs = jsonValue(row.specs);
  return {
    id: text(row.id, 80),
    make: text(row.make),
    model: text(row.model),
    year: Number(row.year) || 0,
    km: Number(row.km) || 0,
    price: Number(row.price) || 0,
    state: text(row.state, 10),
    city: text(row.city),
    registration: text(row.registration, 10).toUpperCase() || undefined,
    writeoff: Boolean(row.writeoff),
    seller: text(row.seller),
    note: text(row.note, 2000),
    featured: stillFeatured(row),
    vin: text(row.vin, 32) || undefined,
    photos: photosOf(jsonValue(row.photos)),
    specs: specs && typeof specs === "object" && !Array.isArray(specs) ? (specs as Specs) : undefined,
    drive:
      specs && typeof specs === "object" && !Array.isArray(specs) && (specs as Specs).drive === "hybrid"
        ? "hybrid"
        : specs && typeof specs === "object" && !Array.isArray(specs) && (specs as Specs).drive === "electric"
          ? "electric"
          : undefined,
    contactName: text(row.contact_name) || undefined,
    contactEmail: text(row.contact_email) || undefined,
    contactPhone: text(row.contact_phone, 40) || undefined,
    ownerEmail: text(row.owner_email) || undefined,
    ebike: text(row.id, 80).startsWith("ebike-"),
    review: adReview(row.review),
  };
}

function partFrom(row: Record<string, unknown>): Part {
  return {
    id: text(row.id, 80),
    title: text(row.title),
    make: text(row.make),
    model: text(row.model),
    year: text(row.year, 10),
    state: text(row.state, 10),
    city: text(row.city),
    price: Number(row.price) || 0,
    description: text(row.description, 2000),
    photos: photosOf(jsonValue(row.photos)),
    featured: stillFeatured(row),
    condition: text(row.condition) === "new" ? "new" : undefined,
    contactName: text(row.contact_name) || undefined,
    contactEmail: text(row.contact_email) || undefined,
    contactPhone: text(row.contact_phone, 40) || undefined,
    ownerEmail: text(row.owner_email) || undefined,
    review: adReview(row.review),
  };
}

function serviceFrom(row: Record<string, unknown>): Service {
  const kind = text(row.service_type);
  const serviceType: ServiceType = kind === "Panel" || kind === "Both" || kind === "Charger" || kind === "Battery" ? kind : "Mechanical";
  return {
    id: text(row.id, 80),
    name: text(row.name),
    serviceType,
    state: text(row.state, 10),
    city: text(row.city),
    suburb: text(row.suburb) || undefined,
    radiusKm: Number.isFinite(Number(row.radius_km)) ? Number(row.radius_km) : 50,
    note: text(row.note, 2000),
    photos: photosOf(jsonValue(row.photos)),
    featured: stillFeatured(row),
    phone: text(row.phone, 40),
    email: text(row.email),
    website: text(row.website) || undefined,
    mobile: Boolean(row.mobile),
    ownerEmail: text(row.owner_email) || undefined,
    review: adReview(row.review),
  };
}

export const publishCar = createServerFn({ method: "POST" })
  .validator((id: string) => text(id, 80))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    if (!data) return { ok: false };
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const rows = await sql<{ id: string }>`update cars set review = 'live' where id = ${data} returning id`;
    return { ok: rows.length > 0 };
  });

export const publishPart = createServerFn({ method: "POST" })
  .validator((id: string) => text(id, 80))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    if (!data) return { ok: false };
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const rows = await sql<{ id: string }>`update parts set review = 'live' where id = ${data} returning id`;
    return { ok: rows.length > 0 };
  });

export const publishService = createServerFn({ method: "POST" })
  .validator((id: string) => text(id, 80))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    if (!data) return { ok: false };
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const rows = await sql<{ id: string }>`update services set review = 'live' where id = ${data} returning id`;
    return { ok: rows.length > 0 };
  });

async function slimRows(rows: ListingRows): Promise<ListingRows> {
  try {
    const { slimPhotoList } = await import("./photo-size.server");
    const slim = <T extends { photos: string[] }>(item: T): T => ({ ...item, photos: slimPhotoList(item.photos) });
    return { cars: rows.cars.map(slim), parts: rows.parts.map(slim), services: rows.services.map(slim) };
  } catch {
    return rows;
  }
}

async function rememberSmallerPhotos(sql: (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>, before: ListingRows, after: ListingRows) {
  const jobs: Promise<unknown>[] = [];
  const queue = (table: "cars" | "parts" | "services", id: string, photos: string[], original: string[]) => {
    if (!id || !photos.length) return;
    const next = JSON.stringify(photos);
    if (next.length >= JSON.stringify(original).length) return;
    if (table === "cars") jobs.push(sql`update cars set photos = ${next}::jsonb where id = ${id}`);
    else if (table === "parts") jobs.push(sql`update parts set photos = ${next}::jsonb where id = ${id}`);
    else jobs.push(sql`update services set photos = ${next}::jsonb where id = ${id}`);
  };
  after.cars.forEach((item, index) => queue("cars", item.id, item.photos, before.cars[index]?.photos ?? []));
  after.parts.forEach((item, index) => queue("parts", item.id, item.photos, before.parts[index]?.photos ?? []));
  after.services.forEach((item, index) => queue("services", item.id, item.photos, before.services[index]?.photos ?? []));
  await Promise.all(jobs);
}

export const listListings = createServerFn({ method: "GET" }).handler(async (): Promise<ListingRows> => {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const [cars, parts, services] = await Promise.all([
    sql<Record<string, unknown>>`select * from cars order by created_at desc`,
    sql<Record<string, unknown>>`select * from parts order by created_at desc`,
    sql<Record<string, unknown>>`select * from services order by created_at desc`,
  ]);
  const raw = { cars: cars.map(carFrom), parts: withListedParts(parts.map(partFrom)), services: services.map(serviceFrom) };
  const slim = await slimRows(raw);
  await rememberSmallerPhotos(sql, raw, slim).catch(() => undefined);
  return slim;
});

export const loadListing = createServerFn({ method: "GET" })
  .validator((key: string) => text(key, 100))
  .handler(async ({ data }): Promise<{ car?: Car; part?: Part; service?: Service } | null> => {
    const split = data.indexOf(":");
    const kind = split > 0 ? data.slice(0, split) : "";
    const id = split > 0 ? text(data.slice(split + 1), 80) : "";
    if (!id || (kind !== "car" && kind !== "part" && kind !== "service")) return null;
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    if (kind === "car") {
      const rows = await sql<Record<string, unknown>>`select * from cars where id = ${id} limit 1`;
      if (!rows[0]) return null;
      const slim = await slimRows({ cars: [carFrom(rows[0])], parts: [], services: [] });
      return { car: slim.cars[0] };
    }
    if (kind === "part") {
      const rows = await sql<Record<string, unknown>>`select * from parts where id = ${id} limit 1`;
      if (!rows[0]) return null;
      const slim = await slimRows({ cars: [], parts: [partFrom(rows[0])], services: [] });
      return { part: slim.parts[0] };
    }
    const rows = await sql<Record<string, unknown>>`select * from services where id = ${id} limit 1`;
    if (!rows[0]) return null;
    const slim = await slimRows({ cars: [], parts: [], services: [serviceFrom(rows[0])] });
    return { service: slim.services[0] };
  });

export const saveCar = createServerFn({ method: "POST" })
  .validator((car: Car) => car)
  .handler(async ({ data }): Promise<{ ok: true }> => {
    if (text(data.id, 80) === "review-demo-ev" && data.review === "pending") return { ok: true };
    if (!text(data.id, 80) || !text(data.make) || !text(data.model) || !text(data.state, 10) || !text(data.city)) {
      throw new Error("Car listing is incomplete.");
    }
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const photos = await photosToStore(data.photos);
    const specs = data.specs ? JSON.stringify(data.specs) : null;
    await sql`
      insert into cars (
        id, make, model, year, km, price, state, city, registration, writeoff, seller, note, featured, vin, photos, specs,
        contact_name, contact_email, contact_phone, owner_email, review
      ) values (
        ${text(data.id, 80)}, ${text(data.make)}, ${text(data.model)}, ${Number(data.year) || 0}, ${Number(data.km) || 0},
        ${Number(data.price) || 0}, ${text(data.state, 10)}, ${text(data.city)}, ${text(data.registration, 10).toUpperCase() || null}, ${Boolean(data.writeoff)}, ${text(data.seller)},
        ${text(data.note, 2000)}, ${Boolean(data.featured)}, ${text(data.vin, 32) || null}, ${photos}::jsonb, ${specs}::jsonb,
        ${text(data.contactName) || null}, ${text(data.contactEmail) || null}, ${text(data.contactPhone, 40) || null}, ${text(data.ownerEmail) || null},
        ${reviewValue(data.review)}
      )
      on conflict (id) do update set
        make = excluded.make,
        model = excluded.model,
        year = excluded.year,
        km = excluded.km,
        price = excluded.price,
        state = excluded.state,
        city = excluded.city,
        registration = excluded.registration,
        writeoff = excluded.writeoff,
        seller = excluded.seller,
        note = excluded.note,
        featured = excluded.featured,
        vin = excluded.vin,
        photos = case when excluded.photos = '[]'::jsonb and cars.photos <> '[]'::jsonb then cars.photos else excluded.photos end,
        specs = excluded.specs,
        contact_name = excluded.contact_name,
        contact_email = excluded.contact_email,
        contact_phone = excluded.contact_phone,
        owner_email = excluded.owner_email,
        review = excluded.review
    `;
    return { ok: true };
  });

export const savePart = createServerFn({ method: "POST" })
  .validator((part: Part) => part)
  .handler(async ({ data }): Promise<{ ok: true }> => {
    if (!text(data.id, 80) || !text(data.title) || !text(data.make) || !text(data.state, 10) || !text(data.city)) {
      throw new Error("Parts listing is incomplete.");
    }
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const photos = await photosToStore(data.photos);
    await sql`
      insert into parts (
        id, title, make, model, year, state, city, price, description, photos, featured, condition,
        contact_name, contact_email, contact_phone, owner_email, review
      ) values (
        ${text(data.id, 80)}, ${text(data.title)}, ${text(data.make)}, ${text(data.model)}, ${text(data.year, 10)},
        ${text(data.state, 10)}, ${text(data.city)}, ${Number(data.price) || 0}, ${text(data.description, 2000)},
        ${photos}::jsonb, ${Boolean(data.featured)}, ${data.condition === "new" ? "new" : "used"},
        ${text(data.contactName) || null}, ${text(data.contactEmail) || null}, ${text(data.contactPhone, 40) || null}, ${text(data.ownerEmail) || null},
        ${reviewValue(data.review)}
      )
      on conflict (id) do update set
        title = excluded.title,
        make = excluded.make,
        model = excluded.model,
        year = excluded.year,
        state = excluded.state,
        city = excluded.city,
        price = excluded.price,
        description = excluded.description,
        photos = case when excluded.photos = '[]'::jsonb and parts.photos <> '[]'::jsonb then parts.photos else excluded.photos end,
        featured = excluded.featured,
        condition = excluded.condition,
        contact_name = excluded.contact_name,
        contact_email = excluded.contact_email,
        contact_phone = excluded.contact_phone,
        owner_email = excluded.owner_email,
        review = excluded.review
    `;
    return { ok: true };
  });

export const saveService = createServerFn({ method: "POST" })
  .validator((service: Service) => service)
  .handler(async ({ data }): Promise<{ ok: true }> => {
    if (!text(data.id, 80) || !text(data.name) || !text(data.state, 10) || !text(data.city)) {
      throw new Error("Workshop listing is incomplete.");
    }
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const serviceType: ServiceType = data.serviceType === "Panel" || data.serviceType === "Both" || data.serviceType === "Charger" || data.serviceType === "Battery" ? data.serviceType : "Mechanical";
    const photos = await photosToStore(data.photos);
    await sql`
      insert into services (
        id, name, service_type, state, city, suburb, radius_km, note, photos, featured, phone, email, website, mobile, owner_email, review
      ) values (
        ${text(data.id, 80)}, ${text(data.name)}, ${serviceType}, ${text(data.state, 10)}, ${text(data.city)},
        ${text(data.suburb)}, ${Number.isFinite(Number(data.radiusKm)) ? Number(data.radiusKm) : 50}, ${text(data.note, 2000)}, ${photos}::jsonb, ${Boolean(data.featured)},
        ${text(data.phone, 40)}, ${text(data.email)}, ${text(data.website, 200)}, ${Boolean(data.mobile)}, ${text(data.ownerEmail) || null},
        ${reviewValue(data.review)}
      )
      on conflict (id) do update set
        name = excluded.name,
        service_type = excluded.service_type,
        state = excluded.state,
        city = excluded.city,
        suburb = excluded.suburb,
        radius_km = excluded.radius_km,
        note = excluded.note,
        photos = case when excluded.photos = '[]'::jsonb and services.photos <> '[]'::jsonb then services.photos else excluded.photos end,
        featured = excluded.featured,
        phone = excluded.phone,
        email = excluded.email,
        website = excluded.website,
        mobile = excluded.mobile,
        owner_email = excluded.owner_email,
        review = excluded.review
    `;
    return { ok: true };
  });

export const featureListing = createServerFn({ method: "POST" })
  .validator((input: { kind: "car" | "part" | "service"; id: string; days?: number; method?: string; plan?: string }) => input)
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const id = text(data.id, 80);
    if (!id) return { ok: true };
    const days = data.days === 365 || data.days === 90 ? data.days : 30;
    const method = data.method === "paypal" ? "paypal" : "card";
    const plan = text(data.plan, 10) || String(days === 365 ? 99 : days === 90 ? 19 : 11);
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    if (data.kind === "car") await sql`update cars set featured = true, featured_until = now() + (${String(days)} || ' days')::interval where id = ${id}`;
    else if (data.kind === "part") await sql`update parts set featured = true, featured_until = now() + (${String(days)} || ' days')::interval where id = ${id}`;
    else await sql`update services set featured = true, featured_until = now() + (${String(days)} || ' days')::interval where id = ${id}`;
    await sql`
      insert into feature_payments (id, listing_kind, listing_id, plan, method, days)
      values (${`${data.kind}-${id}-${Date.now()}`}, ${data.kind}, ${id}, ${plan}, ${method}, ${days})
    `;
    return { ok: true };
  });

export const setListingPremium = createServerFn({ method: "POST" })
  .validator((input: { kind: "car" | "part" | "service"; id: string; on: boolean }) => input)
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const id = text(data.id, 80);
    if (!id) return { ok: true };
    const on = Boolean(data.on);
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    if (data.kind === "car") await sql`update cars set featured = ${on}, featured_until = null where id = ${id}`;
    else if (data.kind === "part") await sql`update parts set featured = ${on}, featured_until = null where id = ${id}`;
    else await sql`update services set featured = ${on}, featured_until = null where id = ${id}`;
    return { ok: true };
  });

export const deleteCar = createServerFn({ method: "POST" })
  .validator((id: string) => id.trim())
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    await sql`delete from cars where id = ${text(data, 80)}`;
    return { ok: true };
  });

export const deletePart = createServerFn({ method: "POST" })
  .validator((id: string) => id.trim())
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    await sql`delete from parts where id = ${text(data, 80)}`;
    return { ok: true };
  });

export const deleteService = createServerFn({ method: "POST" })
  .validator((id: string) => id.trim())
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    await sql`delete from services where id = ${text(data, 80)}`;
    return { ok: true };
  });
