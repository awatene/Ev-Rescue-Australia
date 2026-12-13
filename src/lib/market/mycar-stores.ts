import type { Service } from "@/lib/market/types";

const NOTE =
  "EV battery health test at this store. About 20 minutes. You get a percentage score, plus notes on the cells and voltage.";

function store(slug: string, name: string, state: string, city: string, suburb: string): Service {
  return {
    id: `mycar-${slug.replaceAll("/", "-")}`,
    name: `mycar ${name}`,
    serviceType: "Battery",
    state,
    city,
    suburb,
    radiusKm: 50,
    note: NOTE,
    photos: ["/mycar-battery-test.jpg"],
    featured: false,
    phone: "13 13 28",
    email: "",
    website: `https://www.mycar.com.au/stores/${slug}`,
  };
}

/** mycar stores that offer the EV battery health test. Shown on Battery inspection, not workshops. */
export const MYCAR_BATTERY_STORES: Service[] = [
  store("sa/adelaide-city", "Adelaide City", "SA", "Adelaide", "Adelaide"),
  store("wa/baldivis", "Baldivis", "WA", "Perth", "Baldivis"),
  store("nsw/ballina", "Ballina", "NSW", "Ballina", "Ballina"),
  store("qld/bethania", "Bethania", "QLD", "Logan", "Bethania"),
  store("wa/booragoon", "Booragoon", "WA", "Perth", "Booragoon"),
  store("nsw/brookvale", "Brookvale", "NSW", "Sydney", "Brookvale"),
  store("vic/burwood-east", "Burwood East", "VIC", "Melbourne", "Burwood East"),
  store("qld/cairns-city", "Cairns City", "QLD", "Cairns", "Cairns City"),
  store("vic/campbellfield", "Campbellfield", "VIC", "Melbourne", "Campbellfield"),
  store("nt/casuarina", "Casuarina", "NT", "Darwin", "Casuarina"),
  store("nsw/chatswood", "Chatswood", "NSW", "Sydney", "Chatswood"),
  store("sa/churchill-centre", "Churchill Centre", "SA", "Adelaide", "Kilburn"),
  store("wa/east-perth", "East Perth", "WA", "Perth", "East Perth"),
  store("nsw/pagewood-eastgardens", "Eastgardens", "NSW", "Sydney", "Eastgardens"),
  store("vic/frankston", "Frankston", "VIC", "Melbourne", "Frankston"),
  store("act/fyshwick", "Fyshwick", "ACT", "Canberra", "Fyshwick"),
  store("qld/garden-city", "Garden City", "QLD", "Brisbane", "Upper Mount Gravatt"),
  store("qld/gladstone", "Gladstone", "QLD", "Gladstone", "Gladstone"),
  store("nsw/glendale", "Glendale", "NSW", "Newcastle", "Glendale"),
  store("vic/hartwell", "Hartwell", "VIC", "Melbourne", "Hartwell"),
  store("qld/hervey-bay", "Hervey Bay", "QLD", "Hervey Bay", "Hervey Bay"),
  store("vic/highpoint", "Highpoint", "VIC", "Melbourne", "Maribyrnong"),
  store("nsw/hurstville", "Hurstville", "NSW", "Sydney", "Hurstville"),
  store("wa/joondalup", "Joondalup", "WA", "Perth", "Joondalup"),
  store("tas/launceston", "Launceston", "TAS", "Launceston", "Launceston"),
  store("qld/maroochydore", "Maroochydore", "QLD", "Sunshine Coast", "Maroochydore"),
  store("qld/mount-ommaney", "Mount Ommaney", "QLD", "Brisbane", "Mount Ommaney"),
  store("nsw/narellan", "Narellan", "NSW", "Sydney", "Narellan"),
  store("nsw/parramatta", "Parramatta", "NSW", "Sydney", "Parramatta"),
  store("nsw/penrith", "Penrith", "NSW", "Sydney", "Penrith"),
  store("qld/pimpama", "Pimpama", "QLD", "Gold Coast", "Pimpama"),
  store("vic/reservoir", "Reservoir", "VIC", "Melbourne", "Reservoir"),
  store("sa/reynella", "Reynella", "SA", "Adelaide", "Reynella"),
  store("vic/ringwood", "Ringwood", "VIC", "Melbourne", "Ringwood"),
  store("nsw/seven-hills", "Seven Hills", "NSW", "Sydney", "Seven Hills"),
  store("vic/south-melbourne", "South Melbourne", "VIC", "Melbourne", "South Melbourne"),
  store("qld/stafford", "Stafford", "QLD", "Brisbane", "Stafford"),
  store("nsw/tweed-heads", "Tweed Heads", "NSW", "Tweed Heads", "Tweed Heads"),
  store("vic/waverley-gardens", "Waverley Gardens", "VIC", "Melbourne", "Mulgrave"),
  store("vic/werribee", "Werribee", "VIC", "Melbourne", "Werribee"),
  store("nsw/wollongong", "Wollongong", "NSW", "Wollongong", "Wollongong"),
];

export function withMycarStores(services: Service[]) {
  const premium = new Set(services.filter((item) => item.id.startsWith("mycar-") && item.featured).map((item) => item.id));
  const rest = services.filter((item) => !item.id.startsWith("mycar-"));
  return [...rest, ...MYCAR_BATTERY_STORES.map((item) => (premium.has(item.id) ? { ...item, featured: true } : item))];
}
