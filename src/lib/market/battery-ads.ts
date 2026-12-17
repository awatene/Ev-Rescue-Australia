import { createServerFn } from "@tanstack/react-start";

export type WebBatteryAd = {
  title: string;
  url: string;
  image: string;
  price: string;
  place: string;
  overseas: boolean;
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
    return titled.length >= 8 ? titled.slice(0, 90) : "";
  } catch {
    return "";
  }
}

function cleanUrl(raw: string) {
  try {
    const url = new URL(raw.replace(/\\u0026/g, "&"));
    const item = url.pathname.match(/\/itm\/(\d+)/);
    if (url.hostname.includes("ebay.") && item) {
      const host = url.hostname.replace(/^www\./, "");
      return `https://www.${host}/itm/${item[1]}`;
    }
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
  if (host.includes("ebay.") && /\/itm\/\d+$/.test(url)) return host === "ebay.com.au" ? "ebay" : "overseas";
  if (host.endsWith("gumtree.com.au") && /\/listing\//.test(text)) return "gumtree";
  if (/carsales|drive\.com|redbook|facebook|youtube|wikipedia|community\.ebay/.test(host)) return "";
  if (/\/sch\/|\/s-|cars-for-sale|\/stock\/details|\/vehicles\//.test(text)) return "";
  if (/engine|grille|bumper|door|headlight|tail.?light/.test(text) && !/batter/.test(text)) return "";
  const flat = text.replace(/[^a-z0-9]/g, "");
  const makeKey = make.toLowerCase().replace(/[^a-z0-9]/g, "");
  const mentions = (makeKey.length >= 3 && flat.includes(makeKey)) || modelTokens(model).some((token) => flat.includes(token));
  const battery = /batter|highvoltage/.test(flat);
  const inAustralia = host.endsWith(".au");
  if (!battery && inAustralia) return "";
  if (!battery && !inAustralia) return "";
  const otherMake = ["toyota", "nissan", "hyundai", "kia", "tesla", "byd", "bmw", "audi", "mercedes", "mazda", "ford", "honda"].some(
    (name) => text.includes(name) && !make.toLowerCase().includes(name),
  );
  if (otherMake) return "";
  if (!inAustralia) return mentions || battery ? "overseas" : "";
  if (!mentions && !/high-voltage-battery|highvoltagebattery/.test(flat)) return "";
  return /\/products?\//.test(text) ? "product" : "wrecker";
}

function adTitle(url: string, kind: string, make: string, model: string) {
  if (kind === "ebay") return `${make} ${model} battery · eBay`;
  if (kind === "gumtree") return `${make} ${model} battery · Gumtree`;
  if (kind === "overseas") return titleFromUrl(url) || `${make} ${model} battery · ${hostOf(url)}`;
  return titleFromUrl(url) || `${make} ${model} battery · ${hostOf(url)}`;
}

function formatAud(raw: string | undefined) {
  if (!raw) return "";
  const cleaned = raw.replace(/,/g, "");
  let amount = Number(cleaned);
  if (!Number.isFinite(amount) || amount <= 0) return "";
  if (!cleaned.includes(".") && amount >= 10000) amount = amount / 100;
  return new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 }).format(amount);
}

function mentionsCar(text: string, make: string, model: string) {
  const flat = text.toLowerCase().replace(/[^a-z0-9]/g, "");
  const makeKey = make.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (makeKey.length >= 3 && flat.includes(makeKey)) return true;
  return modelTokens(model).some((token) => flat.includes(token));
}

function isPack(text: string) {
  const flat = text.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!/batter/.test(flat)) return false;
  if (/tray|terminal|cable|holder|clamp|alternator/.test(flat) && !/highvoltage|hybrid|mhev|hev/.test(flat)) return false;
  return true;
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
          if (!isPack(`${title} ${path}`) || !mentionsCar(`${title} ${path}`, make, model)) return [];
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
    if (!title || !isPack(`${title} ${response.url}`) || !mentionsCar(`${title} ${response.url}`, make, model)) return null;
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

async function wreckerLinks(make: string, model: string) {
  const modelName = modelTokens(model).join(" ") || model;
  const query = encodeURIComponent(`${make} ${modelName} battery`);
  try {
    const response = await fetch(`https://www.wholesalecarparts.com.au/?kw=${query}`, {
      signal: AbortSignal.timeout(4000),
      headers: { Accept: "text/html", "User-Agent": "Mozilla/5.0" },
    });
    if (!response.ok) return [] as string[];
    const html = await response.text();
    const links = [...html.matchAll(/href="(https:\/\/www\.wholesalecarparts\.com\.au\/[^"]+)"/g)].map((match) => match[1].split("?")[0]);
    return [...new Set(links)].filter((link) => isPack(link) && mentionsCar(link, make, model)).slice(0, 3);
  } catch {
    return [] as string[];
  }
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
  for (const item of body.output || []) {
    for (const source of item.action?.sources || []) {
      const clean = source.url ? cleanUrl(source.url) : "";
      if (clean.startsWith("https://")) urls.push(clean);
    }
  }
  return urls;
}

async function searchSources(make: string, model: string, year: string, overseas: boolean) {
  const key = process.env.XAI_API_KEY?.trim();
  if (!key) return [] as string[];
  const label = `${year} ${make} ${model}`.trim();
  const queries = overseas
    ? [`site:ebay.com ${label} high voltage battery for sale`, `${make} ${model} battery pack for sale wreckers`]
    : [
        `site:ebay.com.au ${label} high voltage battery for sale`,
        `${make} ${model} battery for sale gumtree Australia`,
        `${make} ${model} high voltage battery wreckers Australia for sale`,
      ];
  const batches = await Promise.all(queries.map((query) => searchOnce(key, query).catch(() => [] as string[])));
  return batches.flat();
}

function chooseAds(found: string[], make: string, model: string) {
  const tagged = found.map((url) => ({ url, kind: listingKind(url, make, model) })).filter((item) => item.kind);
  const pick = (kind: string, count: number) => tagged.filter((item) => item.kind === kind).slice(0, count);
  const seen = new Set<string>();
  return [...pick("ebay", 3), ...pick("gumtree", 2), ...pick("product", 2), ...pick("wrecker", 2), ...pick("overseas", 3)].filter((item) => {
    if (seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
}

export const searchBatteryAds = createServerFn({ method: "POST" })
  .validator((input: { make: string; model: string; year: string }) => input)
  .handler(async ({ data }): Promise<WebBatteryAd[]> => {
    const make = clip(data.make, 40);
    const model = clip(data.model, 40);
    const year = clip(data.year, 4);
    if (!make || !model || !year) return [];
    const [shop, links] = await Promise.all([shopAds(make, model), wreckerLinks(make, model)]);
    const wreckerAds = (await Promise.all(links.map((url) => readPricedPage(url, make, model, false)))).filter((ad): ad is WebBatteryAd => Boolean(ad));
    const seen = new Set<string>();
    let ads = [...shop, ...wreckerAds].filter((ad) => {
      if (!ad.image || !ad.price || seen.has(ad.url)) return false;
      seen.add(ad.url);
      return true;
    });
    if (!ads.length) {
      const urls = await searchSources(make, model, year, false);
      ads = (await Promise.all([...new Set(urls)].slice(0, 4).map((url) => readPricedPage(url, make, model, false)))).filter((ad): ad is WebBatteryAd => Boolean(ad?.image && ad?.price));
    }
    if (!ads.length) {
      const urls = await searchSources(make, model, year, true);
      ads = (await Promise.all([...new Set(urls)].slice(0, 4).map((url) => readPricedPage(url, make, model, true)))).filter((ad): ad is WebBatteryAd => Boolean(ad?.image && ad?.price));
    }
    return ads.slice(0, 4);
  });
