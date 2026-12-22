import { saveProfile } from "@/lib/market/profiles";
import { knownCarFeatures } from "./car-features";
import { AVATAR_COLORS, adReview } from "./data";
import { withMycarStores } from "@/lib/market/mycar-stores";
import { withLocalEvWorkshops } from "@/lib/market/local-ev-stores";
import { withBoschWorkshops } from "@/lib/market/bosch-stores";
import { withRepcoWorkshops } from "@/lib/market/repco-stores";
import { withListedCars } from "@/lib/market/listed-cars";
import { withListedParts } from "@/lib/market/listed-parts";
import { packPhotos } from "./images";
import { featureListing, listListings, publishCar, publishPart, publishService, saveCar, savePart, saveService, deleteCar, deletePart, deleteService, setListingPremium } from "./listings";
import { listReports, saveReport } from "./reports";
import { listMessages, saveMessage, saveMessageRead, saveReply } from "./messages";
import {
  SEVEN_DAYS,
  STORAGE_KEY,
  type Car,
  type Draft,
  type Intent,
  type MarketState,
  type Part,
  type PendingPay,
  type Service,
  type AdMessage,
  type AdFlag,
  type User,
} from "./types";

const DEMO_IDS = new Set([
  "c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8",
  "ebike-1", "ebike-2", "ebike-3", "ebike-4", "ebike-stark-1", "ebike-stark-2", "ebike-stark-3",
  "p1", "p2", "p3", "p4", "p5",
  "s1", "s2", "s3", "s4",
  "review-demo-ev",
]);

function withoutDemos<T extends { id: string }>(items: T[]) {
  return items.filter((item) => !DEMO_IDS.has(item.id));
}

function withoutSeededExploren(services: Service[]) {
  return services.filter((service) => service.id !== "exploren" && !service.note.startsWith("Public EV charging network run by EVSE."));
}

function withListedWebsite(services: Service[]) {
  return services.filter((service) => {
    const site = service.website?.trim() ?? "";
    return site.startsWith("http://") || site.startsWith("https://");
  });
}

function seedState(): MarketState {
  return {
    user: null,
    accounts: [],
    cars: [],
    parts: [],
    services: [],
    messages: [],
    flags: [],
    intent: null,
    draft: null,
    pendingPay: null,
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function str(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function num(value: unknown, fallback = 0) {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function photosOf(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function savedPhoto(value: string) {
  if (value.startsWith("data:image")) return value;
  if (value.startsWith("https://")) return value;
  if (/^\/avatars\/[a-z0-9-]+\.jpg$/.test(value)) return value;
  return undefined;
}

function normalizeUser(value: unknown): User | null {
  const raw = asRecord(value);
  const email = str(raw.email).trim();
  if (!email) return null;
  const role = raw.role === "dealer" ? "dealer" : "private";
  return {
    email,
    name: str(raw.name, email.split("@")[0] || "Member"),
    phone: str(raw.phone),
    role,
    businessName: role === "dealer" ? str(raw.businessName).trim() || undefined : undefined,
    abn: role === "dealer" ? str(raw.abn).replace(/\D/g, "") || undefined : undefined,
    provider: str(raw.provider) || undefined,
    photo: savedPhoto(str(raw.photo)),
    avatarColor: AVATAR_COLORS.some((item) => item.bg === str(raw.avatarColor)) ? str(raw.avatarColor) : undefined,
  };
}

function normalizeCar(value: unknown, index: number): Car {
  const raw = asRecord(value);
  const specsRaw = asRecord(raw.specs);
  const specs = raw.specs
    ? {
        make: str(specsRaw.make),
        model: str(specsRaw.model),
        year: str(specsRaw.year),
        motor: str(specsRaw.motor),
        battery: str(specsRaw.battery),
        range: str(specsRaw.range),
        vin: str(specsRaw.vin) || undefined,
        extra: str(specsRaw.extra) || undefined,
        drive: str(specsRaw.drive) === "hybrid" ? "hybrid" : str(specsRaw.drive) === "electric" ? "electric" : undefined,
        features: knownCarFeatures(specsRaw.features),
      }
    : undefined;
  return {
    id: str(raw.id, `c${index + 1}`),
    make: str(raw.make, "EV"),
    model: str(raw.model, "EV"),
    year: num(raw.year, 2020),
    km: num(raw.km),
    price: num(raw.price),
    state: str(raw.state, "QLD"),
    city: str(raw.city, "Australia"),
    registration: str(raw.registration).toUpperCase() || undefined,
    writeoff: Boolean(raw.writeoff),
    seller: str(raw.seller, "Private"),
    note: str(raw.note),
    featured: Boolean(raw.featured),
    vin: str(raw.vin) || undefined,
    photos: photosOf(raw.photos),
    specs,
    contactName: str(raw.contactName) || undefined,
    contactEmail: str(raw.contactEmail) || undefined,
    contactPhone: str(raw.contactPhone) || undefined,
    website: str(raw.website) || undefined,
    ownerEmail: str(raw.ownerEmail) || undefined,
    ebike: Boolean(raw.ebike) || str(raw.id).startsWith("ebike-"),
    drive: str(raw.drive) === "hybrid" || str(specsRaw.drive) === "hybrid" ? "hybrid" : str(raw.drive) === "electric" || str(specsRaw.drive) === "electric" ? "electric" : undefined,
    review: adReview(raw.review),
  };
}

function normalizePart(value: unknown, index: number): Part {
  const raw = asRecord(value);
  return {
    id: str(raw.id, `p${index + 1}`),
    title: str(raw.title, "EV part"),
    make: str(raw.make, "Other"),
    model: str(raw.model),
    year: str(raw.year),
    state: str(raw.state, "QLD"),
    city: str(raw.city, "Australia"),
    price: num(raw.price),
    description: str(raw.description),
    photos: photosOf(raw.photos),
    featured: Boolean(raw.featured),
    condition: str(raw.condition) === "new" ? "new" : undefined,
    contactName: str(raw.contactName) || undefined,
    contactEmail: str(raw.contactEmail) || undefined,
    contactPhone: str(raw.contactPhone) || undefined,
    website: str(raw.website) || undefined,
    ownerEmail: str(raw.ownerEmail) || undefined,
    review: adReview(raw.review),
  };
}

function normalizeService(value: unknown, index: number): Service {
  const raw = asRecord(value);
  const serviceType = raw.serviceType === "Panel" || raw.serviceType === "Both" || raw.serviceType === "Charger" || raw.serviceType === "Battery" ? raw.serviceType : "Mechanical";
  return {
    id: str(raw.id, `s${index + 1}`),
    name: str(raw.name, "Workshop"),
    serviceType,
    state: str(raw.state, "QLD"),
    city: str(raw.city, "Australia"),
    suburb: str(raw.suburb) || undefined,
    radiusKm: Number.isFinite(Number(raw.radiusKm)) ? Number(raw.radiusKm) : 50,
    note: str(raw.note),
    photos: photosOf(raw.photos),
    featured: Boolean(raw.featured),
    phone: str(raw.phone, "0400 000 000"),
    email: str(raw.email, "workshop@example.com"),
    website: str(raw.website) || undefined,
    mobile: Boolean(raw.mobile),
    ownerEmail: str(raw.ownerEmail) || undefined,
    review: adReview(raw.review),
  };
}

function normalizeMessage(value: unknown, index: number): AdMessage | null {
  const raw = asRecord(value);
  const sellerEmail = str(raw.sellerEmail).trim();
  const text = str(raw.text).trim();
  if (!sellerEmail || !text) return null;
  const kind = raw.kind === "part" ? "part" : "car";
  return {
    id: str(raw.id, `m${index + 1}`),
    kind,
    adId: str(raw.adId),
    adTitle: str(raw.adTitle, "Ad"),
    sellerEmail,
    buyerEmail: str(raw.buyerEmail),
    buyerName: str(raw.buyerName, "Buyer"),
    text,
    createdAt: num(raw.createdAt, Date.now()),
    read: Boolean(raw.read),
    reply: str(raw.reply).trim() || undefined,
    replyAt: num(raw.replyAt) || undefined,
  };
}

function normalizeIntent(value: unknown): Intent {
  const raw = asRecord(value);
  if (raw.kind === "list") return { kind: "list" };
  if (raw.kind === "mine") return { kind: "mine" };
  if (raw.kind === "inbox") return { kind: "inbox" };
  if (raw.kind === "profile") return { kind: "profile" };
  if (raw.kind === "admin") return { kind: "admin", open: str(raw.open) || undefined };
  if (raw.kind === "message" && (raw.target === "car" || raw.target === "part") && str(raw.id)) {
    return { kind: "message", target: raw.target, id: str(raw.id) };
  }
  if (raw.kind === "contact" && str(raw.id)) return { kind: "contact", id: str(raw.id) };
  if (raw.kind === "flag" && str(raw.id)) {
    const target = raw.target === "part" ? "part" : raw.target === "service" ? "service" : "car";
    return { kind: "flag", target, id: str(raw.id) };
  }
  if (raw.kind === "save" && str(raw.id)) {
    const target = raw.target === "part" ? "part" : raw.target === "service" ? "service" : "car";
    return { kind: "save", target, id: str(raw.id) };
  }
  if ((raw.kind === "battery" || raw.kind === "report") && str(raw.id)) {
    const target = raw.target === "part" ? "part" : "car";
    return { kind: raw.kind, target, id: str(raw.id) };
  }
  return null;
}

function normalizeDraft(value: unknown): Draft | null {
  const raw = asRecord(value);
  const savedAt = num(raw.savedAt);
  if (!savedAt) return null;
  if (Date.now() - savedAt > SEVEN_DAYS) return null;
  const valuesRaw = asRecord(raw.values);
  const values: Record<string, string | boolean> = {};
  for (const [key, item] of Object.entries(valuesRaw)) {
    if (typeof item === "string" || typeof item === "boolean") values[key] = item;
  }
  return { savedAt, values, photos: photosOf(raw.photos) };
}

function normalizeFlag(value: unknown): AdFlag | null {
  const raw = asRecord(value);
  const id = str(raw.id);
  const adId = str(raw.adId);
  if (!id || !adId) return null;
  const kind = raw.kind === "part" ? "part" : raw.kind === "service" ? "service" : "car";
  const status = raw.status === "kept" ? "kept" : raw.status === "removed" ? "removed" : "open";
  return {
    id,
    kind,
    adId,
    adTitle: str(raw.adTitle, "Ad"),
    reporterEmail: str(raw.reporterEmail),
    reporterName: str(raw.reporterName, "Member"),
    reason: str(raw.reason, "Other"),
    note: str(raw.note),
    createdAt: num(raw.createdAt, Date.now()),
    status,
  };
}
function normalizePending(value: unknown): PendingPay {
  const raw = asRecord(value);
  if ((raw.kind === "car" || raw.kind === "part" || raw.kind === "service") && str(raw.id)) {
    return { kind: raw.kind, id: str(raw.id) };
  }
  return null;
}

export function normalizeState(value: unknown): MarketState {
  const raw = asRecord(value);
  const cars = withListedCars(withoutDemos(Array.isArray(raw.cars) ? raw.cars.map(normalizeCar) : []));
  const parts = withListedParts(withoutDemos(Array.isArray(raw.parts) ? raw.parts.map(normalizePart) : []));
  const services = withoutSeededExploren(withListedWebsite(withLocalEvWorkshops(withBoschWorkshops(withRepcoWorkshops(withMycarStores(withoutDemos(Array.isArray(raw.services) ? raw.services.map(normalizeService) : [])))))));
  const messages = Array.isArray(raw.messages)
    ? raw.messages.map(normalizeMessage).filter((item): item is AdMessage => item !== null)
    : [];
  const flags = Array.isArray(raw.flags)
    ? raw.flags.map(normalizeFlag).filter((item): item is AdFlag => item !== null)
    : [];
  const accounts = Array.isArray(raw.accounts)
    ? raw.accounts.map(normalizeUser).filter((user): user is User => user !== null)
    : [];
  return {
    user: normalizeUser(raw.user),
    accounts,
    cars,
    parts,
    services,
    messages,
    flags,
    intent: normalizeIntent(raw.intent),
    draft: normalizeDraft(raw.draft),
    pendingPay: normalizePending(raw.pendingPay),
  };
}

const SERVER_SNAPSHOT = JSON.stringify(seedState());

let state: MarketState = normalizeState(JSON.parse(SERVER_SNAPSHOT));
let cache = SERVER_SNAPSHOT;
let loaded = false;
const listeners = new Set<() => void>();

function persist() {
  cache = JSON.stringify(state);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, cache);
    } catch {
      const slim = {
        ...state,
        cars: state.cars.map((car) => ({ ...car, photos: [] })),
        parts: state.parts.map((part) => ({ ...part, photos: [] })),
        services: state.services.map((service) => ({ ...service, photos: [] })),
        draft: state.draft ? { ...state.draft, photos: [] } : null,
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
      } catch {
        // Keep the in-memory copy for this visit.
      }
    }
  }
  listeners.forEach((listener) => listener());
}

function ensureLoaded() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    state = normalizeState(JSON.parse(raw));
    cache = JSON.stringify(state);
    if (cache !== raw) localStorage.setItem(STORAGE_KEY, cache);
  } catch {
    state = normalizeState(JSON.parse(SERVER_SNAPSHOT));
    cache = JSON.stringify(state);
  }
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getClientSnapshot() {
  ensureLoaded();
  return cache;
}

export function getServerSnapshot() {
  return SERVER_SNAPSHOT;
}

export function subscribeReady(listener: () => void) {
  return () => {
    void listener;
  };
}

export function getReady() {
  return true;
}

export function getReadyServer() {
  return false;
}

function update(recipe: (current: MarketState) => MarketState) {
  ensureLoaded();
  state = recipe(state);
  persist();
}

export function readState() {
  ensureLoaded();
  return state;
}

export function signInUser(user: User) {
  update((current) => {
    const email = user.email.trim().toLowerCase();
    const existing = current.accounts.find((account) => account.email.toLowerCase() === email);
    const next = existing
      ? {
          ...existing,
          ...user,
          email: existing.email,
          name: user.name || existing.name,
          phone: user.phone || existing.phone,
          role: user.role || existing.role,
          photo: user.photo === undefined ? existing.photo : user.photo,
          businessName: user.businessName ?? existing.businessName,
          abn: user.abn ?? existing.abn,
        }
      : { ...user, email: user.email.trim() };
    const accounts = existing
      ? current.accounts.map((account) => (account.email.toLowerCase() === email ? next : account))
      : [...current.accounts, next];
    queueMicrotask(() => {
      void saveProfile({ data: next }).catch(() => undefined);
    });
    return { ...current, user: next, accounts };
  });
  void refreshSharedMessages();
}

export function updateUser(patch: Partial<User>) {
  let saved: User | null = null;
  update((current) => {
    if (!current.user) return current;
    const previous = current.user.email;
    const email = (patch.email ?? previous).trim();
    const same = (value?: string) => !!value && value.toLowerCase() === previous.toLowerCase();
    const taken = current.accounts.some(
      (account) => account.email.toLowerCase() === email.toLowerCase() && !same(account.email),
    );
    if (!email || taken) return current;
    const next = { ...current.user, ...patch, email };
    saved = next;
    const move = (value?: string) => (same(value) ? email : value);
    return {
      ...current,
      user: next,
      accounts: current.accounts.map((account) => (same(account.email) ? next : account)),
      cars: current.cars.map((car) => ({ ...car, ownerEmail: move(car.ownerEmail), contactEmail: move(car.contactEmail) })),
      parts: current.parts.map((part) => ({ ...part, ownerEmail: move(part.ownerEmail), contactEmail: move(part.contactEmail) })),
      services: current.services.map((service) => ({
        ...service,
        ownerEmail: move(service.ownerEmail),
        email: same(service.email) ? email : service.email,
      })),
      messages: current.messages.map((message) => ({
        ...message,
        sellerEmail: same(message.sellerEmail) ? email : message.sellerEmail,
        buyerEmail: same(message.buyerEmail) ? email : message.buyerEmail,
      })),
    };
  });
  if (saved) void saveProfile({ data: saved }).catch(() => undefined);
}

let signingOut = false;

export function isSigningOut() {
  return signingOut;
}

export function signOut() {
  signingOut = true;
  update((current) => ({ ...current, user: null }));
}

export function setIntent(intent: Intent) {
  update((current) => ({ ...current, intent }));
}

export function consumeIntent() {
  ensureLoaded();
  const intent = state.intent;
  if (intent) update((current) => ({ ...current, intent: null }));
  return intent;
}

export function saveDraft(draft: Draft) {
  update((current) => ({ ...current, draft }));
}

export function clearDraft() {
  update((current) => ({ ...current, draft: null }));
}

export function setPendingPay(pendingPay: PendingPay) {
  update((current) => ({ ...current, pendingPay }));
}

function mergeById<T extends { id: string; photos?: string[] }>(remote: T[], local: T[]) {
  const localById = new Map(local.map((item) => [item.id, item]));
  const merged = remote.map((item) => {
    const previous = localById.get(item.id);
    const remotePhotos = item.photos ?? [];
    const localPhotos = previous?.photos ?? [];
    if (remotePhotos.length || !localPhotos.length) return item;
    return { ...item, photos: localPhotos };
  });
  const seen = new Set(remote.map((item) => item.id));
  return [...merged, ...local.filter((item) => !seen.has(item.id))];
}

const REVIEW_DEMO_ID = "review-demo-ev";
const REVIEW_DEMO_KEY = "evr-review-demo";
const REMOVED_KEY = "evr-removed-listings";
const APPROVED_KEY = "evr-approved-listings";
const REJECTED_KEY = "evr-rejected-listings";

function listingKey(kind: "car" | "part" | "service", id: string) {
  return `${kind}:${id}`;
}

function readKeys(storageKey: string) {
  if (typeof window === "undefined") return new Set<string>();
  try {
    const raw = JSON.parse(window.localStorage.getItem(storageKey) || "[]");
    return new Set(Array.isArray(raw) ? raw.filter((item): item is string => typeof item === "string") : []);
  } catch {
    return new Set<string>();
  }
}

function writeKeys(storageKey: string, keys: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify([...keys]));
  } catch {
    // The in-memory decision still applies for this visit.
  }
}

function rememberRemoved(kind: "car" | "part" | "service", id: string) {
  const removed = readKeys(REMOVED_KEY);
  removed.add(listingKey(kind, id));
  writeKeys(REMOVED_KEY, removed);
  const approved = readKeys(APPROVED_KEY);
  if (approved.delete(listingKey(kind, id))) writeKeys(APPROVED_KEY, approved);
}

function rememberApproved(kind: "car" | "part" | "service", id: string) {
  const approved = readKeys(APPROVED_KEY);
  approved.add(listingKey(kind, id));
  writeKeys(APPROVED_KEY, approved);
}

function forgetKey(storageKey: string, key: string) {
  const keys = readKeys(storageKey);
  if (!keys.delete(key)) return;
  writeKeys(storageKey, keys);
}

function applyListingDecisions<T extends { id: string; review?: "pending" | "rejected" | "paused" }>(
  kind: "car" | "part" | "service",
  remote: T[],
  local: T[],
) {
  const removed = readKeys(REMOVED_KEY);
  const approved = readKeys(APPROVED_KEY);
  const rejected = readKeys(REJECTED_KEY);
  return mergeById(remote, local)
    .filter((item) => !removed.has(listingKey(kind, item.id)))
    .map((item) => {
      const key = listingKey(kind, item.id);
      if (rejected.has(key)) {
        if (item.review === "pending" || item.review === "rejected") return { ...item, review: "rejected" as const };
        forgetKey(REJECTED_KEY, key);
        return item;
      }
      if (!approved.has(key)) return item;
      if (item.review !== "pending") {
        forgetKey(APPROVED_KEY, key);
        return item;
      }
      return { ...item, review: undefined };
    });
}

async function retryRemoved() {
  const removed = [...readKeys(REMOVED_KEY)];
  await Promise.all(
    removed.map(async (key) => {
      const split = key.indexOf(":");
      const kind = key.slice(0, split);
      const id = key.slice(split + 1);
      if (!id) return;
      try {
        if (kind === "car") await deleteCar({ data: id });
        else if (kind === "part") await deletePart({ data: id });
        else if (kind === "service") await deleteService({ data: id });
        else return;
        forgetKey(REMOVED_KEY, key);
      } catch {
        // Keep it hidden and try again next time the admin opens the site.
      }
    }),
  );
}

export async function refreshSharedListings() {
  ensureLoaded();
  const approved = [...readKeys(APPROVED_KEY)];
  try {
    const remote = await listListings();
    update((current) => ({
      ...current,
      cars: withListedCars(withoutDemos(applyListingDecisions("car", remote.cars, current.cars))),
      parts: withListedParts(withoutDemos(applyListingDecisions("part", remote.parts, current.parts))),
      services: withoutSeededExploren(withListedWebsite(withLocalEvWorkshops(withBoschWorkshops(withRepcoWorkshops(withMycarStores(withoutDemos(applyListingDecisions("service", remote.services, current.services)))))))),
    }));
    await Promise.all(approved.map((key) => publishApproved(key)));
    await restorePhotos(remote);
    await retryRemoved();
    if (reviewDemoFinished() && readState().cars.some((car) => car.id === REVIEW_DEMO_ID && car.review === "pending")) {
      removeCar(REVIEW_DEMO_ID);
    }
  } catch {
    update((current) => ({ ...current, cars: withListedCars(current.cars), parts: withListedParts(current.parts), services: withoutSeededExploren(withListedWebsite(withLocalEvWorkshops(withBoschWorkshops(withRepcoWorkshops(withMycarStores(current.services)))))) }));
  }
}

async function publishApproved(key: string) {
  const split = key.indexOf(":");
  const kind = key.slice(0, split);
  const id = key.slice(split + 1);
  if (!id) return;
  try {
    if (kind === "car") {
      const published = await publishCar({ data: id });
      const car = readState().cars.find((item) => item.id === id);
      if (!published.ok && car) await saveCar({ data: { ...car, review: undefined } });
      return;
    }
    if (kind === "part") {
      const published = await publishPart({ data: id });
      const part = readState().parts.find((item) => item.id === id);
      if (!published.ok && part) await savePart({ data: { ...part, review: undefined } });
      return;
    }
    if (kind === "service") {
      const published = await publishService({ data: id });
      const service = readState().services.find((item) => item.id === id);
      if (!published.ok && service) await saveService({ data: { ...service, review: undefined } });
    }
  } catch {
    // Leave the local approval in place and try again next visit.
  }
}

async function restorePhotos(remote: { cars: Car[]; parts: Part[]; services: Service[] }) {
  const current = readState();
  const jobs: Promise<unknown>[] = [];
  for (const car of current.cars) {
    if (!photoMissing(remote.cars, car)) continue;
    jobs.push(packPhotos(car.photos).then((photos) => (photos.length ? saveCar({ data: { ...car, photos } }) : undefined)));
  }
  for (const part of current.parts) {
    if (!photoMissing(remote.parts, part)) continue;
    jobs.push(packPhotos(part.photos).then((photos) => (photos.length ? savePart({ data: { ...part, photos } }) : undefined)));
  }
  for (const service of current.services) {
    if (!photoMissing(remote.services, service)) continue;
    jobs.push(packPhotos(service.photos).then((photos) => (photos.length ? saveService({ data: { ...service, photos } }) : undefined)));
  }
  await Promise.all(jobs.map((job) => job.catch(() => undefined)));
}

function photoMissing(remote: { id: string; photos: string[] }[], item: { id: string; photos: string[] }) {
  if (!item.photos.length) return false;
  const saved = remote.find((row) => row.id === item.id);
  return !saved || saved.photos.length === 0;
}

function reviewDemoFinished() {
  try {
    return localStorage.getItem(REVIEW_DEMO_KEY) === "done" || readKeys(REMOVED_KEY).has(listingKey("car", REVIEW_DEMO_ID)) || readKeys(APPROVED_KEY).has(listingKey("car", REVIEW_DEMO_ID));
  } catch {
    return false;
  }
}

function finishReviewDemo(id: string) {
  if (id !== REVIEW_DEMO_ID) return;
  try {
    localStorage.setItem(REVIEW_DEMO_KEY, "done");
  } catch {
    // The accept or reject is still stored with the other listing decisions.
  }
}

export function ensureReviewDemo() {
  ensureLoaded();
  if (!reviewDemoFinished()) return;
  if (state.cars.some((car) => car.id === REVIEW_DEMO_ID && car.review === "pending")) removeCar(REVIEW_DEMO_ID);
}

export function addCar(car: Car) {
  if (readKeys(REMOVED_KEY).has(listingKey("car", car.id))) return;
  forgetKey(REJECTED_KEY, listingKey("car", car.id));
  update((current) => ({ ...current, cars: [car, ...current.cars.filter((item) => item.id !== car.id)] }));
  if (car.id === REVIEW_DEMO_ID && car.review === "pending" && reviewDemoFinished()) return;
  void saveCar({ data: car }).catch(() => undefined);
}

export function approveCar(id: string) {
  rememberApproved("car", id);
  finishReviewDemo(id);
  update((current) => ({
    ...current,
    cars: current.cars.map((car) => (car.id === id ? { ...car, review: undefined } : car)),
  }));
  void publishApproved(`car:${id}`);
}

export function approvePart(id: string) {
  rememberApproved("part", id);
  update((current) => ({
    ...current,
    parts: current.parts.map((part) => (part.id === id ? { ...part, review: undefined } : part)),
  }));
  void publishApproved(`part:${id}`);
}

export function approveService(id: string) {
  rememberApproved("service", id);
  update((current) => ({
    ...current,
    services: current.services.map((service) => (service.id === id ? { ...service, review: undefined } : service)),
  }));
  void publishApproved(`service:${id}`);
}

export function removeCar(id: string) {
  rememberRemoved("car", id);
  finishReviewDemo(id);
  update((current) => ({ ...current, cars: current.cars.filter((car) => car.id !== id) }));
  void deleteCar({ data: id })
    .then(() => forgetKey(REMOVED_KEY, listingKey("car", id)))
    .catch(() => undefined);
}

export function removePart(id: string) {
  rememberRemoved("part", id);
  update((current) => ({ ...current, parts: current.parts.filter((part) => part.id !== id) }));
  void deletePart({ data: id })
    .then(() => forgetKey(REMOVED_KEY, listingKey("part", id)))
    .catch(() => undefined);
}

export function removeService(id: string) {
  rememberRemoved("service", id);
  update((current) => ({ ...current, services: current.services.filter((service) => service.id !== id) }));
  void deleteService({ data: id })
    .then(() => forgetKey(REMOVED_KEY, listingKey("service", id)))
    .catch(() => undefined);
}

export function pauseCar(id: string, paused: boolean) {
  let next: Car | undefined;
  update((current) => ({
    ...current,
    cars: current.cars.map((car) => {
      if (car.id !== id) return car;
      if (paused && car.review && car.review !== "paused") return car;
      next = { ...car, review: paused ? "paused" : undefined };
      return next;
    }),
  }));
  if (next) void saveCar({ data: next }).catch(() => undefined);
}

export function pausePart(id: string, paused: boolean) {
  let next: Part | undefined;
  update((current) => ({
    ...current,
    parts: current.parts.map((part) => {
      if (part.id !== id) return part;
      if (paused && part.review && part.review !== "paused") return part;
      next = { ...part, review: paused ? "paused" : undefined };
      return next;
    }),
  }));
  if (next) void savePart({ data: next }).catch(() => undefined);
}

export function pauseService(id: string, paused: boolean) {
  let next: Service | undefined;
  update((current) => ({
    ...current,
    services: current.services.map((service) => {
      if (service.id !== id) return service;
      if (paused && service.review && service.review !== "paused") return service;
      next = { ...service, review: paused ? "paused" : undefined };
      return next;
    }),
  }));
  if (next) void saveService({ data: next }).catch(() => undefined);
}

export function addFlag(flag: AdFlag) {
  update((current) => ({
    ...current,
    flags: [flag, ...current.flags.filter((item) => item.id !== flag.id)],
  }));
  void saveReport({ data: flag }).catch(() => undefined);
}

export function settleFlag(id: string, status: "kept" | "removed") {
  let next: AdFlag | undefined;
  update((current) => {
    next = current.flags.find((item) => item.id === id);
    return {
      ...current,
      flags: current.flags.map((item) => (item.id === id ? { ...item, status } : item)),
    };
  });
  if (next) void saveReport({ data: { ...next, status } }).catch(() => undefined);
}

export async function refreshSharedReports() {
  ensureLoaded();
  try {
    const remote = await listReports();
    update((current) => {
      const seen = new Set(remote.map((item) => item.id));
      return { ...current, flags: [...remote, ...current.flags.filter((item) => !seen.has(item.id))] };
    });
  } catch {
    // Keep reports saved on this device if the database is unavailable.
  }
}

export function addPart(part: Part) {
  forgetKey(REJECTED_KEY, listingKey("part", part.id));
  update((current) => ({ ...current, parts: [part, ...current.parts.filter((item) => item.id !== part.id)] }));
  void savePart({ data: part }).catch(() => undefined);
}

export function addService(service: Service) {
  forgetKey(REJECTED_KEY, listingKey("service", service.id));
  update((current) => ({ ...current, services: [service, ...current.services.filter((item) => item.id !== service.id)] }));
  void saveService({ data: service }).catch(() => undefined);
}

function rejectionNote(title: string) {
  return [
    `EV Rescue did not approve your ad: ${title}.`,
    "",
    "The ad is back on your account under My ads. It is not on the public site. Press Edit, fix it, then publish again.",
    "",
    "How to place an ad:",
    "1. Sign in.",
    "2. Press Post ad free now, or open My ads and press Edit.",
    "3. Choose EV, parts or a workshop.",
    "4. Fill in make, model, year, state and city.",
    "5. Add clear photos of the real vehicle, part or workshop. Tick up to 10 photos, then upload them.",
    "6. Press Publish free ad.",
    "",
    "Use true details and photos of the item you are selling. A copied photo, or a photo that is not the item, will be checked again.",
  ].join("\n");
}

function tellSeller(kind: "car" | "part", adId: string, title: string, owner?: string) {
  const sellerEmail = owner?.trim();
  if (!sellerEmail) return;
  addMessage({
    id: `reject-${adId}-${Date.now()}`,
    kind,
    adId,
    adTitle: title,
    sellerEmail,
    buyerEmail: "notices@ev-rescue-au.com.au",
    buyerName: "EV Rescue",
    text: rejectionNote(title),
    createdAt: Date.now(),
    read: false,
  });
}

function rememberRejected(kind: "car" | "part" | "service", id: string) {
  const key = listingKey(kind, id);
  const rejected = readKeys(REJECTED_KEY);
  rejected.add(key);
  writeKeys(REJECTED_KEY, rejected);
  const approved = readKeys(APPROVED_KEY);
  if (approved.delete(key)) writeKeys(APPROVED_KEY, approved);
}

export function rejectCar(id: string) {
  if (id === REVIEW_DEMO_ID) {
    removeCar(id);
    return;
  }
  const car = readState().cars.find((item) => item.id === id);
  if (!car) return;
  rememberRejected("car", id);
  const next = { ...car, review: "rejected" as const };
  update((current) => ({ ...current, cars: current.cars.map((item) => (item.id === id ? next : item)) }));
  void saveCar({ data: next }).catch(() => undefined);
  tellSeller("car", id, `${car.year} ${car.make} ${car.model}`.trim(), car.ownerEmail || car.contactEmail);
}

export function rejectPart(id: string) {
  const part = readState().parts.find((item) => item.id === id);
  if (!part) return;
  rememberRejected("part", id);
  const next = { ...part, review: "rejected" as const };
  update((current) => ({ ...current, parts: current.parts.map((item) => (item.id === id ? next : item)) }));
  void savePart({ data: next }).catch(() => undefined);
  tellSeller("part", id, part.title, part.ownerEmail || part.contactEmail);
}

export function rejectService(id: string) {
  const service = readState().services.find((item) => item.id === id);
  if (!service) return;
  rememberRejected("service", id);
  const next = { ...service, review: "rejected" as const };
  update((current) => ({ ...current, services: current.services.map((item) => (item.id === id ? next : item)) }));
  void saveService({ data: next }).catch(() => undefined);
  tellSeller("car", id, service.name, service.ownerEmail || service.email);
}

export async function refreshSharedMessages() {
  ensureLoaded();
  const email = state.user?.email;
  if (!email) return;
  try {
    const remote = await listMessages({ data: { email } });
    const mine = email.toLowerCase();
    update((current) => ({
      ...current,
      messages: mergeById(
        remote,
        current.messages.filter(
          (message) => message.sellerEmail.toLowerCase() === mine || message.buyerEmail.toLowerCase() === mine,
        ),
      ),
    }));
  } catch {
    // Keep the messages already on this device.
  }
}

export function addMessage(message: AdMessage) {
  update((current) => ({ ...current, messages: [message, ...current.messages.filter((item) => item.id !== message.id)] }));
  void saveMessage({ data: message }).catch(() => undefined);
}

export function replyToMessage(id: string, reply: string) {
  const text = reply.trim();
  if (!id || !text) return;
  const email = state.user?.email || "";
  update((current) => ({
    ...current,
    messages: current.messages.map((message) =>
      message.id === id ? { ...message, reply: text, replyAt: Date.now() } : message,
    ),
  }));
  void saveReply({ data: { id, email, reply: text } }).catch(() => undefined);
}

export function markMessageRead(id: string) {
  const email = state.user?.email || "";
  update((current) => ({
    ...current,
    messages: current.messages.map((message) => (message.id === id ? { ...message, read: true } : message)),
  }));
  void saveMessageRead({ data: { id, email } }).catch(() => undefined);
}

export function markInboxRead(email: string) {
  const mine = email.trim().toLowerCase();
  update((current) => ({
    ...current,
    messages: current.messages.map((message) =>
      message.sellerEmail.toLowerCase() === mine ? { ...message, read: true } : message,
    ),
  }));
}

export function markFeatured(pending: PendingPay, plan = "11", method: "card" | "paypal" = "card") {
  if (!pending) return;
  const days = plan === "99" ? 365 : plan === "19" ? 90 : 30;
  update((current) => {
    if (pending.kind === "car") {
      return {
        ...current,
        pendingPay: null,
        cars: current.cars.map((car) => (car.id === pending.id ? { ...car, featured: true } : car)),
      };
    }
    if (pending.kind === "part") {
      return {
        ...current,
        pendingPay: null,
        parts: current.parts.map((part) => (part.id === pending.id ? { ...part, featured: true } : part)),
      };
    }
    return {
      ...current,
      pendingPay: null,
      services: current.services.map((service) =>
        service.id === pending.id ? { ...service, featured: true } : service,
      ),
    };
  });
  void featureListing({ data: { ...pending, days, method, plan } }).catch(() => undefined);
}

export function setPremium(kind: "car" | "part" | "service", id: string, on: boolean) {
  update((current) => {
    if (kind === "car") {
      return { ...current, cars: current.cars.map((car) => (car.id === id ? { ...car, featured: on } : car)) };
    }
    if (kind === "part") {
      return { ...current, parts: current.parts.map((part) => (part.id === id ? { ...part, featured: on } : part)) };
    }
    return { ...current, services: current.services.map((service) => (service.id === id ? { ...service, featured: on } : service)) };
  });
  void setListingPremium({ data: { kind, id, on } }).catch(() => undefined);
}
