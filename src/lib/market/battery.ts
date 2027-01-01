import { createServerFn } from "@tanstack/react-start";
import { demoSpecs, factsFor } from "@/lib/market/data";

export type BatteryLookup = {
  chemistry: string;
  makeup: string;
  capacity: string;
  range: string;
  note: string;
  longevity: string;
  videoUrl: string;
  videoTitle: string;
  videos: { url: string; title: string }[];
};

function clip(value: unknown, max = 180) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function youtubeId(value: string) {
  const match = value.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{11})/);
  return match?.[1] ?? "";
}

function hasWord(text: string, token: string) {
  const safe = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${safe}([^a-z0-9]|$)`).test(text);
}

function yearsInTitle(title: string) {
  const found = new Set<number>();
  const text = title.toLowerCase();
  for (const match of text.matchAll(/\b(?:19|20)\d{2}\b/g)) found.add(Number(match[0]));
  for (const match of text.matchAll(/\bmy\s?(\d{2})\b/g)) {
    const short = Number(match[1]);
    found.add(short >= 80 ? 1900 + short : 2000 + short);
  }
  return [...found];
}

function sameYearTitle(title: string, year: string) {
  const wanted = Number(year);
  if (!wanted) return true;
  const years = yearsInTitle(title);
  return years.length === 0 || years.every((value) => value === wanted);
}

function sameCarTitle(title: string, make: string, model: string) {
  const text = title.toLowerCase();
  const makeKey = make.toLowerCase().trim();
  const modelTokens = model.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (!makeKey || !modelTokens.length) return false;
  return hasWord(text, makeKey) && modelTokens.every((token) => hasWord(text, token));
}

function negativeTitle(title: string) {
  const text = title.replace(/[’‘]/g, "'");
  return /rip[\s-]*off|\bscams?\b|\bfraud|\bavoid\b|\bworst\b|\bregrets?\b|\bproblems?\b|\bissues?\b|\bfail(?:ed|ure|ures|ing|s)?\b|\bbad\b|\bawful\b|\bterrible\b|\bhorrible\b|\bhates?\b|\bhated\b|\bdislike|\bwarnings?\b|\brecalls?\b|\bfires?\b|\bdead\b|\bdying\b|\bdied\b|\bwaste[ds]?\b|\bjunk\b|\btrash\b|\bbroken\b|\bmistakes?\b|\bnightmare|\bdisaster|\bdanger|\bunsafe\b|\bexplos|\blawsuit|\bsucks\b|\bruined\b|\bcomplaints?\b|\bdisappoint|\bexpensive\b|\bcostly\b|\bshock(?:ing|ed)?\b|\blies?\b|\bfake\b|\blemon\b|\bfaulty?\b|\bdefects?\b|\bdefective\b|\bnot worth\b|\bstay away\b|\bbeware\b|\bdon'?t buy\b|\bdo not buy\b|\bnever buy\b|\boverpriced\b|\bpoor\b|\buseless\b|\bworthless\b|\bgarbage\b|\bcaution\b/i.test(text);
}

function pairVideos(raw: string, make: string, model: string, year: string) {
  const hits: { videoUrl: string; videoTitle: string; score: number }[] = [];
  const seen = new Set<string>();
  for (const part of raw.split('"videoRenderer"').slice(1)) {
    const id = part.match(/"videoId":"([A-Za-z0-9_-]{11})"/)?.[1];
    const title = clip(part.match(/"title":\{"runs":\[\{"text":"(.*?)"\}/)?.[1], 140);
    if (!id || !title || seen.has(id) || negativeTitle(title) || !sameCarTitle(title, make, model) || !sameYearTitle(title, year)) continue;
    seen.add(id);
    const text = title.toLowerCase();
    let score = 0;
    if (year && hasWord(text, year)) score += 5;
    if (/battery|range|charging/.test(text)) score += 6;
    if (/great|excellent|reliable|impress|love|amazing|solid|happy|efficient|owner|last|health|longev/.test(text)) score += 3;
    hits.push({ videoUrl: `https://www.youtube.com/watch?v=${id}`, videoTitle: title, score });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 6).map(({ videoUrl, videoTitle }) => ({ videoUrl, videoTitle }));
}

async function youtubeSearch(make: string, model: string, year: string) {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  const query = `"${year} ${make} ${model}" battery`;
  if (key) {
    const url = new URL("https://www.googleapis.com/youtube/v3/search");
    url.searchParams.set("part", "snippet");
    url.searchParams.set("type", "video");
    url.searchParams.set("videoEmbeddable", "true");
    url.searchParams.set("maxResults", "8");
    url.searchParams.set("safeSearch", "moderate");
    url.searchParams.set("relevanceLanguage", "en");
    url.searchParams.set("regionCode", "AU");
    url.searchParams.set("q", query);
    url.searchParams.set("key", key);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (response.ok) {
        const body = (await response.json()) as {
          items?: Array<{ id?: { videoId?: string }; snippet?: { title?: string } }>;
        };
        const hits = (body.items ?? [])
          .filter((item) => /^[A-Za-z0-9_-]{11}$/.test(item.id?.videoId ?? ""))
          .map((item) => ({
            videoUrl: `https://www.youtube.com/watch?v=${item.id?.videoId}`,
            videoTitle: clip(item.snippet?.title, 140) || `${make} ${model} battery`,
          }))
          .filter((item) => sameCarTitle(item.videoTitle, make, model) && sameYearTitle(item.videoTitle, year) && !negativeTitle(item.videoTitle))
          .slice(0, 6);
        if (hits.length) return hits;
      }
    } catch {
      // Fall through to the public search.
    }
  }
  try {
    const response = await fetch("https://www.youtube.com/youtubei/v1/search?prettyPrint=false", {
      method: "POST",
      signal: AbortSignal.timeout(4000),
      headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0" },
      body: JSON.stringify({
        context: { client: { clientName: "WEB", clientVersion: "2.20240101.00.00", hl: "en", gl: "AU" } },
        query,
      }),
    });
    if (!response.ok) return [];
    return pairVideos(await response.text(), make, model, year);
  } catch {
    return [];
  }
}

async function realYoutube(url: string) {
  const id = youtubeId(url);
  if (!id) return { videoUrl: "", videoTitle: "" };
  const watch = `https://www.youtube.com/watch?v=${id}`;
  try {
    const response = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(watch)}&format=json`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return { videoUrl: "", videoTitle: "" };
    const body = (await response.json()) as { title?: string };
    const videoTitle = clip(body.title, 140) || "Real-world battery test";
    if (negativeTitle(videoTitle)) return { videoUrl: "", videoTitle: "" };
    return { videoUrl: watch, videoTitle };
  } catch {
    return { videoUrl: "", videoTitle: "" };
  }
}

const LFP = { chemistry: "LFP", makeup: "Lithium iron phosphate (LiFePO4), called LFP" };
const NMC = { chemistry: "NMC", makeup: "Lithium nickel manganese cobalt oxide (LiNiMnCoO2), called NMC" };
const NCA = { chemistry: "NCA", makeup: "Lithium nickel cobalt aluminium oxide (LiNiCoAlO2), called NCA" };

function namedChemistry(make: string, model: string, year: string) {
  const key = `${make} ${model}`.toLowerCase();
  const built = Number(year) || 0;
  if (key.includes("model y") && /rwd|rear-wheel|standard/.test(key)) return LFP;
  if (key.includes("model y")) return NMC;
  if (key.includes("model 3") && /rwd|rear-wheel|standard/.test(key)) return built > 0 && built < 2021 ? NCA : LFP;
  if (key.includes("model 3") || key.includes("model s") || key.includes("model x")) return key.includes("model 3") ? NMC : NCA;
  if (/atto|dolphin|\bseal\b|blade|ev5|ora/.test(key)) return LFP;
  if (/ioniq|ev6|ev9|kona electric|niro ev|leaf|zs ev|mg4|xc40|polestar|ix3/.test(key)) return NMC;
  return null;
}

function expandChemistry(value: string) {
  const text = value.toUpperCase();
  if (text.includes("LIFEPO") || /\bLFP\b/.test(text) || text.includes("IRON PHOSPHATE")) return LFP;
  if (/\bNCA\b/.test(text) || text.includes("COBALT ALUM")) return NCA;
  if (/\bNMC\b/.test(text) || text.includes("MANGANESE COBALT")) return NMC;
  return null;
}

const VIN_YEAR: Record<string, number> = {
  A: 2010, B: 2011, C: 2012, D: 2013, E: 2014, F: 2015, G: 2016, H: 2017,
  J: 2018, K: 2019, L: 2020, M: 2021, N: 2022, P: 2023, R: 2024, S: 2025,
  T: 2026, V: 2027, W: 2028, X: 2029, Y: 2030,
};

function teslaDrive(model: string, motor: string) {
  if (model === "Y") {
    if ("DJRS".includes(motor)) return "Rear-wheel drive";
    if ("EK".includes(motor)) return "Long Range";
    if ("FL".includes(motor)) return "Performance";
  }
  if (model === "3") {
    if ("AJRS".includes(motor)) return "Rear-wheel drive";
    if ("BK".includes(motor)) return "Long Range";
    if ("CT".includes(motor)) return "Performance";
  }
  return "";
}

function teslaFromVin(vin: string) {
  const clean = vin.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(clean)) return null;
  const plant = clean.slice(0, 3);
  if (plant !== "LRW" && plant !== "5YJ" && plant !== "7SA" && plant !== "XP7" && plant !== "7G2") return null;
  const model = clean[3] ?? "";
  const battery = clean[6] ?? "";
  const motor = clean[7] ?? "";
  const year = VIN_YEAR[clean[9] ?? ""] ?? 0;
  const shanghaiOrBerlin = plant === "LRW" || plant === "XP7";
  const chem = battery === "F" ? LFP : battery === "E" && shanghaiOrBerlin ? NMC : null;
  if (!chem || (model !== "Y" && model !== "3")) return null;
  const drive = teslaDrive(model, motor);
  if (!drive) return null;
  const recent = year >= 2025;
  const highland = year >= 2024;
  let km = "";
  let pack = "";
  if (model === "Y" && drive === "Rear-wheel drive") {
    km = recent ? "466" : "455";
    pack = recent ? "about 63 kWh" : "about 60 kWh";
  } else if (model === "Y" && drive === "Long Range") {
    km = recent ? "600" : "533";
    pack = recent ? "about 79 kWh" : "about 75 kWh";
  } else if (model === "Y" && drive === "Performance") {
    km = recent ? "580" : "514";
    pack = "about 75 kWh";
  } else if (model === "3" && drive === "Rear-wheel drive") {
    km = highland ? "513" : "491";
    pack = "about 60 kWh";
  } else if (model === "3" && drive === "Long Range") {
    km = highland ? "629" : "602";
    pack = "about 75 kWh";
  } else if (model === "3" && drive === "Performance") {
    km = highland ? "528" : "547";
    pack = "about 75 kWh";
  }
  if (!km) return null;
  return {
    ...chem,
    capacity: pack,
    range: `From this VIN: about ${km} km WLTP for the ${drive} pack${year ? ` (${year})` : ""}. Listed range for this battery, not a test of this car.`,
    note: "Read from the VIN battery and motor characters.",
  };
}

function localLookup(make: string, model: string, year: string): BatteryLookup {
  const specs = demoSpecs(make, model, year, "");
  const facts = factsFor(make, model);
  const pack = specs.battery.replace(/^Typical for this model:\s*/i, "");
  const named = namedChemistry(make, model, year) ?? expandChemistry(`${pack} ${facts.battery}`);
  const modelRange = specs.range.replace(/^Typical for this model:\s*/i, "");
  return {
    chemistry: named?.chemistry || "Not listed",
    makeup: named?.makeup || "Chemical makeup is not published for this exact model. Ask the seller which pack this car has.",
    capacity: pack,
    range: `No VIN on this ad, so this is the model’s usual band, not one car: ${modelRange}.`,
    note: facts.battery,
    longevity:
      "Most of these batteries are built for about 15–20 years and often lose around 1–2% of capacity a year. Many still hold more than 80% after a long life of normal driving. That is typical for the model, not a test of this exact car.",
    videoUrl: "",
    videoTitle: "",
    videos: [],
  };
}

export const lookupBatteryType = createServerFn({ method: "POST" })
  .validator((input: { make: string; model: string; year: string; vin?: string }) => input)
  .handler(async ({ data }): Promise<BatteryLookup> => {
    const make = clip(data.make, 40);
    const model = clip(data.model, 40);
    const year = clip(data.year, 4);
    const vin = clip(data.vin, 17);
    if (!make || !model || !year) throw new Error("Choose the make, model and year first.");
    const fromVin = teslaFromVin(vin);
    const fallback = localLookup(make, model, year);
    if (fromVin) {
      fallback.chemistry = fromVin.chemistry;
      fallback.makeup = fromVin.makeup;
      fallback.capacity = fromVin.capacity;
      fallback.range = fromVin.range;
      fallback.note = fromVin.note;
    }
    const apiKey = process.env.XAI_API_KEY;
    const searchedPromise = youtubeSearch(make, model, year);
    const aiPromise = apiKey
      ? fetch("https://api.x.ai/v1/chat/completions", {
          method: "POST",
          signal: AbortSignal.timeout(12000),
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model: "grok-4.5",
            temperature: 0,
            max_tokens: 420,
            messages: [
              {
                role: "system",
                content:
                  "You answer with JSON only, no markdown. Keys: chemistry, makeup, capacity, note, longevity, videoUrl, videoTitle. chemistry is LFP, NMC, NCA, or Unknown. makeup is the chemical name and formula, such as Lithium iron phosphate (LiFePO4). capacity is the usual pack size, or a short range if that model had more than one, or Unknown. note is one short sentence. longevity is two short sentences on how long this type of battery usually lasts in real use: years, about how much capacity it loses each year, and kilometres if that is published. Say the figures are typical for the model, not a test of one exact car. videoUrl is a real YouTube watch link of a positive long-term battery health or longevity video for this model. Never a problem, failure, recall, fire, complaint or rip-off video. If you are not certain that exact video exists, use an empty string. videoTitle is that video's name, or empty. Use published information only. Never claim this is a reading of one exact car.",
              },
              {
                role: "user",
                content: `Make: ${make}. Model: ${model}. Year: ${year}.${vin ? ` VIN: ${vin}.` : ""} What battery type was usual for this model, how long does that battery usually last, and is there a real-world YouTube test?`,
              },
            ],
          }),
        }).catch(() => null)
      : Promise.resolve(null);
    const [searched, response] = await Promise.all([searchedPromise, aiPromise]);
    const videos = searched.slice(0, 6).map((hit) => ({ url: hit.videoUrl, title: hit.videoTitle }));
    if (videos[0]) {
      fallback.videoUrl = videos[0].url;
      fallback.videoTitle = videos[0].title;
    }
    fallback.videos = videos;
    if (!response?.ok) return fallback;
    try {
      const body = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const raw = body.choices?.[0]?.message?.content ?? "";
      const json = raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1);
      const parsed = JSON.parse(json) as Partial<BatteryLookup>;
      const named = fromVin ?? namedChemistry(make, model, year) ?? expandChemistry(clip(parsed.chemistry, 80)) ?? expandChemistry(clip(parsed.makeup, 120));
      const chemistry = named?.chemistry || (clip(parsed.chemistry, 40) && clip(parsed.chemistry, 40) !== "Unknown" ? clip(parsed.chemistry, 40) : fallback.chemistry);
      const makeup = named?.makeup || clip(parsed.makeup, 160) || fallback.makeup;
      const capacity = fromVin?.capacity || clip(parsed.capacity, 60) || fallback.capacity || "Unknown";
      const range = fromVin?.range || fallback.range;
      const note = fromVin?.note || clip(parsed.note, 220) || "This is typical for the model, not a reading of this exact car.";
      const longevity =
        clip(parsed.longevity, 420) ||
        "Most modern EV batteries are built to last about 15–20 years and often keep more than 80% of their capacity after many years of normal driving. That is typical for the model, not a test of this exact car.";
      const foundVideo = videos.length ? { videoUrl: "", videoTitle: "" } : await realYoutube(clip(parsed.videoUrl, 180));
      const video = videos[0]
        ? { videoUrl: videos[0].url, videoTitle: videos[0].title }
        : sameCarTitle(foundVideo.videoTitle, make, model) && sameYearTitle(foundVideo.videoTitle, year)
          ? foundVideo
          : { videoUrl: "", videoTitle: "" };
      const chosen = videos.length ? videos : video.videoUrl ? [{ url: video.videoUrl, title: video.videoTitle }] : [];
      return {
        chemistry,
        makeup,
        capacity,
        range,
        note,
        longevity,
        videoUrl: chosen[0]?.url || "",
        videoTitle: chosen[0]?.title || "",
        videos: chosen,
      };
    } catch {
      return fallback;
    }
  });

const HOME_CHANNELS = ["OutofSpecRenew", "OGSMechanics", "infinitevbatteries", "electricviking"];

async function channelFeed(handle: string) {
  const [shorts, videos] = await Promise.all([channelShorts(handle).catch(() => []), channelVideos(handle).catch(() => [])]);
  const feed: { id: string; title: string; wide?: boolean }[] = [];
  const seen = new Set<string>();
  for (const item of [...shorts, ...videos]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    feed.push(item);
  }
  return feed;
}

function mixForDay(batches: { id: string; title: string; wide?: boolean }[][], size = 9) {
  const day = sydneyDayNumber();
  const mixed: { id: string; title: string; wide?: boolean }[] = [];
  const seen = new Set<string>();
  const longest = Math.max(...batches.map((batch) => batch.length), 0);
  for (let step = 0; step < longest && mixed.length < size; step += 1) {
    for (const batch of batches) {
      if (!batch.length || mixed.length >= size) continue;
      const item = batch[(day + step) % batch.length];
      if (!item || seen.has(item.id)) continue;
      seen.add(item.id);
      mixed.push(item);
    }
  }
  return mixed;
}

export const batteryRepairShorts = createServerFn({ method: "GET" }).handler(async (): Promise<{ id: string; title: string; wide?: boolean }[]> => {
  try {
    const batches = await Promise.all(HOME_CHANNELS.map((handle) => channelFeed(handle).catch(() => [])));
    return mixForDay(batches);
  } catch {
    return [];
  }
});

function shortTitle(label: string) {
  const text = label.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)));
  return clip(text.replace(/,\s*[\d.,]+\s*(?:thousand|million|billion)?\s*views\b.*$/i, "").replace(/\s*-\s*play Short$/i, ""), 90);
}

async function channelShorts(handle: string) {
  const response = await fetch(`https://www.youtube.com/@${handle}/shorts`, {
    signal: AbortSignal.timeout(4000),
    headers: { "User-Agent": "Mozilla/5.0", "Accept-Language": "en" },
  });
  if (!response.ok) return [];
  const raw = await response.text();
  const shorts: { id: string; title: string }[] = [];
  const seen = new Set<string>();
  for (const part of raw.split("shortsLockupViewModel").slice(1)) {
    const id = part.match(/"videoId":"([A-Za-z0-9_-]{11})"/)?.[1] ?? "";
    const label = part.match(/"accessibilityText":"([^"]+)"/)?.[1] ?? "";
    const title = shortTitle(label);
    if (!id || seen.has(id) || !/batter/i.test(title) || negativeTitle(title)) continue;
    seen.add(id);
    shorts.push({ id, title });
  }
  return shorts;
}

async function channelVideos(handle: string) {
  const response = await fetch(`https://www.youtube.com/@${handle}/videos`, {
    signal: AbortSignal.timeout(4000),
    headers: { "User-Agent": "Mozilla/5.0", "Accept-Language": "en" },
  });
  if (!response.ok) return [];
  const raw = await response.text();
  const videos: { id: string; title: string; wide: boolean }[] = [];
  const seen = new Set<string>();
  for (const part of raw.split("lockupViewModel").slice(1)) {
    const id = part.match(/"videoId":"([A-Za-z0-9_-]{11})"/)?.[1] ?? "";
    const title = shortTitle(part.match(/"content":"([^"]{8,160})"/)?.[1] ?? "");
    if (!id || seen.has(id) || !/batter|hybrid|electric|\bev\b|isolation|remanufactur/i.test(title) || negativeTitle(title)) continue;
    seen.add(id);
    videos.push({ id, title, wide: true });
  }
  return videos;
}

function sydneyDayNumber() {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const [year, month, date] = day.split("-").map(Number);
  return Math.floor(Date.UTC(year, month - 1, date) / 86_400_000);
}
