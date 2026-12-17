import { createServerFn } from "@tanstack/react-start";

export type WebBatteryAd = {
  title: string;
  url: string;
  image: string;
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

function adPlace(url: string, kind: string) {
  if (kind === "ebay") return "eBay Australia";
  if (kind === "gumtree") return "Gumtree";
  if (kind === "overseas") return `Overseas · ${hostOf(url)}`;
  return hostOf(url);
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
    let chosen = chooseAds([...new Set(await searchSources(make, model, year, false))], make, model).filter((item) => item.kind !== "overseas");
    if (!chosen.length) chosen = chooseAds([...new Set(await searchSources(make, model, year, true))], make, model);
    if (!chosen.length) {
      const query = encodeURIComponent(`${make} ${model} high voltage battery`);
      chosen = [{ url: `https://www.ebay.com.au/sch/i.html?_nkw=${query}&LH_PrefLoc=1`, kind: "ebay" }];
    }
    const plain = () =>
      chosen.map((item) => ({
        title: adTitle(item.url, item.kind, make, model),
        url: item.url,
        image: "",
        place: adPlace(item.url, item.kind),
        overseas: item.kind === "overseas",
      }));
    return await Promise.race([
      Promise.all(
        chosen.map(async (item) => ({
          title: adTitle(item.url, item.kind, make, model),
          url: item.url,
          image: item.kind === "ebay" || item.kind === "gumtree" || item.kind === "overseas" ? "" : await pageImage(item.url),
          place: adPlace(item.url, item.kind),
          overseas: item.kind === "overseas",
        })),
      ),
      new Promise<WebBatteryAd[]>((resolve) => setTimeout(() => resolve(plain()), 2500)),
    ]);
  });
