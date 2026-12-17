import { createServerFn } from "@tanstack/react-start";

export type WebBatteryAd = {
  title: string;
  url: string;
  image: string;
  price: string;
  place: string;
  overseas: boolean;
  note?: string;
};

function clip(value: unknown, max = 80) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

function modelTokens(model: string) {
  const skip = new Set(["recharge", "long", "range", "hybrid", "electric", "pure", "auto", "awd", "rwd", "phev"]);
  return model
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2 && !skip.has(token));
}

function titleFromUrl(url: string) {
  try {
    const bits = decodeURIComponent(new URL(url).pathname).split("/").filter(Boolean);
    const slug = (bits[bits.length - 1] || "").replace(/\.(html|htm|php|aspx)$/i, "");
    const words = slug.replace(/[-_+]+/g, " ").replace(/\b\d{5,}\b/g, "").replace(/\s+/g, " ").trim();
    const titled = words.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
    if (titled.length < 8 || !/[a-z]/i.test(titled)) return "";
    if (/^[a-z]{0,3}\d{5,}$/i.test(words.replace(/\s+/g, ""))) return "";
    return titled.slice(0, 90);
  } catch {
    return "";
  }
}

function cleanUrl(raw: string) {
  try {
    const url = new URL(raw.replace(/\\u0026/g, "&"));
    url.hash = "";
    url.search = "";
    return url.href.replace(/\/$/, "");
  } catch {
    return "";
  }
}

function listingKind(url: string, make: string, model: string) {
  const host = hostOf(url);
  let text = url.toLowerCase();
  try {
    text = decodeURIComponent(url).toLowerCase();
  } catch {
    text = url.toLowerCase();
  }
  if (host.includes("ebay.") && /\/itm\//.test(url)) return host === "ebay.com.au" ? "ebay" : "overseas";
  if (host.endsWith("gumtree.com.au") && /\/listing\//.test(text)) return "gumtree";
  if (/carsales|drive\.com|redbook|facebook|youtube|wikipedia|community\.ebay/.test(host)) return "";
  if (/\/sch\/|\/s-|cars-for-sale|\/stock\/details|\/vehicles\//.test(text)) return "";
  if (/engine|grille|bumper|door|headlight|tail.?light/.test(text) && !/batter/.test(text)) return "";
  const flat = text.replace(/[^a-z0-9]/g, "");
  const battery = /batter|highvoltage/.test(flat);
  if (!battery) return "";
  const otherMake = ["toyota", "nissan", "hyundai", "kia", "tesla", "byd", "bmw", "audi", "mercedes", "mazda", "ford", "honda", "volvo", "gwm"].some(
    (name) => text.includes(name) && !make.toLowerCase().includes(name),
  );
  if (otherMake) return "";
  if (!host.endsWith(".au")) return "overseas";
  return /\/products?\//.test(text) ? "product" : "wrecker";
}

function adTitle(url: string, kind: string, make: string, model: string) {
  const fromUrl = titleFromUrl(url);
  if (fromUrl) return fromUrl;
  if (kind === "ebay") return `${make} ${model} battery · eBay`;
  if (kind === "gumtree") return `${make} ${model} battery · Gumtree`;
  return `${make} ${model} battery · ${hostOf(url)}`;
}

function formatAud(raw: string | undefined) {
  if (!raw) return "";
  const cleaned = raw.replace(/,/g, "");
  let amount = Number(cleaned);
  if (!Number.isFinite(amount) || amount <= 0) return "";
  if (!cleaned.includes(".") && amount >= 10000) amount = amount / 100;
  return new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 }).format(amount);
}

function sameCar(text: string, make: string, model: string) {
  let decoded = text.toLowerCase();
  try {
    decoded = decodeURIComponent(text).toLowerCase();
  } catch {
    decoded = text.toLowerCase();
  }
  const flat = decoded.replace(/[^a-z0-9]/g, "");
  const skip = new Set(["recharge", "long", "range", "hybrid", "electric", "pure", "auto", "awd", "rwd", "phev", "series", "plus"]);
  const keys = model
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token && !skip.has(token) && (token.length >= 2 || /\d/.test(token)));
  if (!keys.length || !keys.every((token) => flat.includes(token))) return false;
  const otherMake = ["toyota", "nissan", "hyundai", "kia", "tesla", "byd", "bmw", "audi", "mercedes", "mazda", "ford", "honda", "volvo", "gwm", "subaru"].some(
    (name) => decoded.includes(name) && !make.toLowerCase().includes(name) && !model.toLowerCase().includes(name),
  );
  if (otherMake) return false;
  const makeKey = make.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (makeKey.length >= 2 && flat.includes(makeKey)) return true;
  return keys.some((token) => token.length >= 3 && token !== "model");
}

function isPack(text: string) {
  const flat = text.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!/batter/.test(flat)) return false;
  if (/12v|16v|auxiliary|auxbattery|tray|terminal|cable|holder|clamp|alternator/.test(flat)) return false;
  return /highvoltage|hvbattery|hvpack|tractionbattery|batterypack|kwh|mhev/.test(flat);
}

const AU_SHOPS = [
  { base: "https://allgoodparts.com.au", place: "Allgood Parts" },
  { base: "https://shop.thwreckers.com.au", place: "T&H Wreckers" },
];

async function shopAds(make: string, model: string) {
  const ads: WebBatteryAd[] = [];
  const batches = await Promise.all(
    AU_SHOPS.map(async (shop) => {
      try {
        const modelName = modelTokens(model).join(" ") || model;
        const url = `${shop.base}/search/suggest.json?q=${encodeURIComponent(`${make} ${modelName} high voltage battery`)}&resources[type]=product&resources[limit]=10`;
        const response = await fetch(url, { signal: AbortSignal.timeout(4000), headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0" } });
        if (!response.ok) return [] as WebBatteryAd[];
        const body = (await response.json()) as { resources?: { results?: { products?: Array<{ title?: string; price?: string; image?: string; url?: string }> } } };
        return (body.resources?.results?.products || []).flatMap((product) => {
          const title = clip(product.title, 90);
          const price = formatAud(product.price);
          const image = product.image?.startsWith("//") ? `https:${product.image}` : product.image || "";
          const path = product.url?.split("?")[0] || "";
          if (!title || !price || !image.startsWith("https://") || !path) return [];
          if (!isPack(`${title} ${path}`) || !sameCar(`${title} ${path}`, make, model)) return [];
          return [{ title, url: new URL(path, shop.base).href, image, price, place: shop.place, overseas: false }];
        });
      } catch {
        return [] as WebBatteryAd[];
      }
    }),
  );
  for (const ad of batches.flat()) {
    if (!ads.some((item) => item.url === ad.url)) ads.push(ad);
  }
  return ads;
}

async function readPricedPage(url: string, make: string, model: string, overseas: boolean) {
  if (/ebay\.|gumtree\./i.test(url)) return null;
  try {
    const response = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(4000),
      headers: { Accept: "text/html", "User-Agent": "Mozilla/5.0" },
    });
    if (!response.ok) return null;
    const html = (await response.text()).slice(0, 180000);
    const title = clip(meta(html, "og:title").replace(/&/g, "&") || titleFromUrl(response.url), 90);
    if (!title || !isPack(`${title} ${response.url}`) || !sameCar(`${title} ${response.url}`, make, model)) return null;
    const price = formatAud(html.match(/itemprop="price"[^>]*content="([0-9.]+)"/i)?.[1] || html.match(/"price"\s*:\s*"([0-9.]+)"/)?.[1]);
    let image = meta(html, "og:image");
    if (!image.startsWith("http") || /logo|icon|sprite/i.test(image)) {
      const file = html.match(/\/assets\/full\/[^"']+\.(?:jpg|jpeg|png|webp)/i)?.[0] || "";
      image = file ? new URL(file, response.url).href : "";
    }
    if (image.startsWith("//")) image = `https:${image}`;
    if (!price || !image.startsWith("https://")) return null;
    return { title, url: response.url, image, price, place: hostOf(response.url), overseas } satisfies WebBatteryAd;
  } catch {
    return null;
  }
}

const YARDS = [
  { base: "https://www.wholesalecarparts.com.au", place: "Wholesale Car Parts" },
  { base: "https://www.citywrecker.com.au", place: "City Wreckers" },
];

async function wreckerQuery(base: string, place: string, query: string) {
  try {
    const response = await fetch(`${base}/?kw=${encodeURIComponent(query)}`, {
      signal: AbortSignal.timeout(6000),
      headers: { Accept: "text/html", "User-Agent": "Mozilla/5.0" },
    });
    if (!response.ok) return [] as WebBatteryAd[];
    const html = await response.text();
    const ads: WebBatteryAd[] = [];
    for (const block of html.split('itemtype="http://schema.org/Product"').slice(1)) {
      const named =
        block.match(/class="product-image"[^>]*alt="([^"]+)"/)?.[1] ||
        block.match(/alt="([^"]+)"[^>]*class="product-image"/)?.[1] ||
        block.match(/itemprop="name"\s+content="([^"]+)"/)?.[1] ||
        block.match(/<h3[^>]*itemprop="name"[^>]*>([\s\S]*?)<\/h3>/)?.[1]?.replace(/<[^>]+>/g, " ");
      const title = clip(named, 90);
      const href = block.match(/href="([^"]+)"/)?.[1]?.split("?")[0] || "";
      const imagePath = block.match(/(?:src|content)="(\/assets\/(?:thumb|full)\/[^"]+)"/)?.[1] || "";
      const price = formatAud(block.match(/itemprop="price"[^>]*content="([0-9.]+)"/)?.[1]);
      let url = "";
      try {
        url = new URL(href, base).href;
      } catch {
        url = "";
      }
      if (!title || !url.startsWith("https://") || !isPack(`${title} ${url}`)) continue;
      const image = imagePath ? new URL(imagePath, base).href : "";
      ads.push({
        title,
        url,
        image,
        price,
        place: image ? place : hostOf(url),
        overseas: false,
        note: image ? undefined : "This website has a used HV battery for this car.",
      });
    }
    const seen = new Set<string>();
    return ads.filter((ad) => {
      if (seen.has(ad.url)) return false;
      seen.add(ad.url);
      return true;
    });
  } catch {
    return [] as WebBatteryAd[];
  }
}

async function wreckerAds(make: string, model: string) {
  const modelName = modelTokens(model).join(" ") || model;
  const query = `${make} ${modelName} high voltage battery`;
  const batches = await Promise.all(YARDS.map((yard) => wreckerQuery(yard.base, yard.place, query)));
  const matched = batches.map((batch) => batch.filter((ad) => sameCar(`${ad.title} ${ad.url}`, make, model)));
  const picked: WebBatteryAd[] = [];
  for (let index = 0; picked.length < 4; index += 1) {
    let added = false;
    for (const batch of matched) {
      const ad = batch[index];
      if (!ad || picked.some((item) => item.url === ad.url)) continue;
      picked.push(ad);
      added = true;
      if (picked.length >= 4) break;
    }
    if (!added) break;
  }
  return picked;
}

function meta(html: string, name: string) {
  const first = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]+content=["']([^"']+)["']`, "i");
  const second = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${name}["']`, "i");
  return html.match(first)?.[1] || html.match(second)?.[1] || "";
}

async function pageImage(url: string) {
  try {
    const response = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(2500),
      headers: { Accept: "text/html", "User-Agent": "Mozilla/5.0" },
    });
    if (!response.ok) return "";
    const html = (await response.text()).slice(0, 120000);
    const raws = [
      meta(html, "og:image"),
      ...[...html.matchAll(/<(?:img|source)[^>]+(?:src|data-src)=["']([^"']+)["']/gi)].map((match) => match[1]),
    ];
    let best = "";
    let bestScore = 0;
    for (const raw of raws) {
      let image = "";
      try {
        image = new URL(raw, response.url).href;
      } catch {
        continue;
      }
      if (!image.startsWith("https://") || !/\.(jpe?g|png|webp|avif)(\?|$)/i.test(image)) continue;
      if (/logo|icon|sprite|pixel|placeholder|afterpay|payment|cropped-untitled|\/marketing\//i.test(image)) continue;
      const score = /\/uploads\/|\/thumb\/|\/products\/|wp-content/i.test(image) ? 3 : 1;
      if (score > bestScore) {
        best = image;
        bestScore = score;
      }
    }
    return best;
  } catch {
    return "";
  }
}

async function searchOnce(key: string, query: string) {
  const response = await fetch("https://api.x.ai/v1/responses", {
    method: "POST",
    signal: AbortSignal.timeout(7000),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: "grok-4.5",
      max_output_tokens: 20,
      reasoning: { effort: "low" },
      tools: [{ type: "web_search" }],
      input: [{ role: "user", content: `Search once: ${query} Reply OK.` }],
    }),
  });
  if (!response.ok) return [] as string[];
  const body = (await response.json()) as {
    output?: Array<{ action?: { sources?: Array<{ url?: string }> } }>;
  };
  const urls: string[] = [];
  const push = (value: string | undefined) => {
    const clean = value ? cleanUrl(value) : "";
    if (clean.startsWith("https://") && !/x\.ai|google\.com\/search/.test(clean)) urls.push(clean);
  };
  for (const item of body.output || []) {
    for (const source of item.action?.sources || []) push(source.url);
  }
  for (const match of JSON.stringify(body).matchAll(/https:\/\/[^"\\\s]+/g)) push(match[0]);
  return urls;
}

async function searchSources(make: string, model: string, year: string) {
  const key = process.env.XAI_API_KEY?.trim();
  if (!key) return [] as string[];
  const label = [year, make, model].filter(Boolean).join(" ");
  const queries = [
    `used ${label} high voltage battery pack for sale Australia wreckers`,
    `${make} ${model} battery for sale site:ebay.com.au OR site:gumtree.com.au`,
    `${make} ${model} high voltage battery pack for sale site:ebay.com`,
  ];
  const batches = await Promise.all(queries.map((query) => searchOnce(key, query).catch(() => [] as string[])));
  return batches.flat();
}

function asTile(url: string, make: string, model: string): WebBatteryAd | null {
  if (!sameCar(url, make, model) || !isPack(url)) return null;
  const kind = listingKind(url, make, model);
  if (!kind) return null;
  return {
    title: adTitle(url, kind, make, model),
    url,
    image: "",
    price: "",
    place: hostOf(url),
    overseas: kind === "overseas",
  };
}

function rankAd(ad: WebBatteryAd, make: string, model: string) {
  const text = `${ad.title} ${ad.url}`;
  return (ad.overseas ? 0 : 4) + (sameCar(text, make, model) ? 3 : 0) + (ad.price ? 2 : 0) + (ad.image ? 1 : 0);
}

function preferAustralia(ads: WebBatteryAd[]) {
  const local = ads.filter((ad) => !ad.overseas);
  return (local.length ? local : ads).slice(0, 4);
}

export const searchBatteryAds = createServerFn({ method: "POST" })
  .validator((input: { make: string; model: string; year: string }) => input)
  .handler(async ({ data }): Promise<WebBatteryAd[]> => {
    const make = clip(data.make, 40);
    const model = clip(data.model, 40);
    const year = clip(data.year, 4);
    if (!make || !model) return [];
    const [shop, wrecker, urls] = await Promise.all([shopAds(make, model), wreckerAds(make, model), searchSources(make, model, year)]);
    const tiles = new Map<string, WebBatteryAd>();
    for (const ad of [...shop, ...wrecker]) tiles.set(ad.url, ad);
    for (const url of urls) {
      const tile = asTile(url, make, model);
      if (tile && !tiles.has(tile.url)) tiles.set(tile.url, tile);
    }
    const ranked = [...tiles.values()].sort((a, b) => rankAd(b, make, model) - rankAd(a, make, model));
    return preferAustralia(ranked.filter((ad) => sameCar(`${ad.title} ${ad.url}`, make, model)));
  });
