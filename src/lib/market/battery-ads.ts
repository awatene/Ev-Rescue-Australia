import { createServerFn } from "@tanstack/react-start";

export type WebBatteryAd = {
  title: string;
  url: string;
  image: string;
  place: string;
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

function keepListing(url: string, make: string, model: string) {
  const host = hostOf(url);
  if (!host.endsWith(".au")) return false;
  if (/carsales|drive\.com|redbook|facebook|youtube|wikipedia|gumtree/.test(host)) return false;
  let text = "";
  try {
    text = decodeURIComponent(url).toLowerCase();
  } catch {
    return false;
  }
  const flat = text.replace(/[^a-z0-9]/g, "");
  const makeKey = make.toLowerCase().replace(/[^a-z0-9]/g, "");
  const mentionsMake = makeKey.length >= 3 && flat.includes(makeKey);
  const mentionsModel = modelTokens(model).some((token) => flat.includes(token));
  const battery = /batter|highvoltage/.test(flat);
  if (!battery) return false;
  const otherMake = ["toyota", "nissan", "hyundai", "kia", "tesla", "byd", "bmw", "audi", "mercedes", "mazda", "ford", "honda"].some(
    (name) => text.includes(name) && !make.toLowerCase().includes(name),
  );
  if (otherMake) return false;
  if (/\/cars\/|\/stock\/|\/vehicles\/|used-cars|cars-for-sale/.test(text)) return false;
  return mentionsMake || mentionsModel || /high-voltage-battery|highvoltagebattery/.test(flat);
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

async function searchSources(make: string, model: string, year: string) {
  const key = process.env.XAI_API_KEY?.trim();
  if (!key) return [] as string[];
  const response = await fetch("https://api.x.ai/v1/responses", {
    method: "POST",
    signal: AbortSignal.timeout(7000),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: "grok-4.5",
      max_output_tokens: 40,
      reasoning: { effort: "low" },
      tools: [{ type: "web_search" }],
      input: [
        {
          role: "user",
          content: `Search once: used ${make} ${model} high voltage battery pack for sale wreckers Australia. Reply OK.`,
        },
      ],
    }),
  });
  if (!response.ok) return [];
  const body = (await response.json()) as {
    output?: Array<{ action?: { sources?: Array<{ url?: string }> } }>;
  };
  const urls: string[] = [];
  const push = (value: string) => {
    const clean = value.replace(/\\u0026/g, "&").split("?")[0];
    if (clean.startsWith("https://") && !/x\.ai|google\.com\/search/.test(clean)) urls.push(clean);
  };
  for (const item of body.output || []) {
    for (const source of item.action?.sources || []) {
      if (source.url) push(source.url);
    }
  }
  for (const match of JSON.stringify(body).matchAll(/https:\/\/[^"\\\s]+/g)) push(match[0]);
  return urls;
}

export const searchBatteryAds = createServerFn({ method: "POST" })
  .validator((input: { make: string; model: string; year: string }) => input)
  .handler(async ({ data }): Promise<WebBatteryAd[]> => {
    const make = clip(data.make, 40);
    const model = clip(data.model, 40);
    const year = clip(data.year, 4);
    if (!make || !model || !year) return [];
    const found = [...new Set(await searchSources(make, model, year))];
    let urls = found.filter((url) => keepListing(url, make, model)).slice(0, 4);
    if (!urls.length) {
      urls = found
        .filter((url) => {
          const host = hostOf(url);
          if (!host.endsWith(".au")) return false;
          if (/carsales|drive\.com|redbook|facebook|youtube|wikipedia/.test(host)) return false;
          try {
            return /batter|wreck|parts/.test(decodeURIComponent(url).toLowerCase());
          } catch {
            return false;
          }
        })
        .slice(0, 4);
    }
    const plain = () =>
      urls.map((url) => ({
        title: titleFromUrl(url) || `Used battery · ${hostOf(url)}`,
        url,
        image: "",
        place: hostOf(url),
      }));
    return await Promise.race([
      Promise.all(
        urls.map(async (url) => ({
          title: titleFromUrl(url) || `Used battery · ${hostOf(url)}`,
          url,
          image: await pageImage(url),
          place: hostOf(url),
        })),
      ),
      new Promise<WebBatteryAd[]>((resolve) => setTimeout(() => resolve(plain()), 3000)),
    ]);
  });
