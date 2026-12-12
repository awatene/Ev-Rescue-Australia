import type { Service } from "@/lib/market/types";

function workshop(
  slug: string,
  name: string,
  state: string,
  city: string,
  suburb: string,
  phone: string,
  website: string,
  photo?: string,
): Service {
  return {
    id: `local-ev-${slug}`,
    name,
    serviceType: "Mechanical",
    state,
    city,
    suburb,
    radiusKm: 0,
    note: `${name} is an independent workshop in ${suburb}, not a franchise. They service electric or hybrid vehicles and have their own website.`,
    photos: photo ? [photo] : [],
    featured: false,
    phone,
    email: "",
    website,
  };
}

/** Independent EV workshops only. Not Bosch, Repco, mycar or other franchisees. Preview only. */
export const LOCAL_EV_WORKSHOPS: Service[] = [
  workshop("sydney-hybrid", "Sydney Hybrid & Electric Cars", "NSW", "Sydney", "Wetherill Park", "0403 147 717", "https://www.sydneyhybridelectriccars.com.au/", "/local-ev/sydney.png"),
  workshop("eurowerke", "EuroWerke", "NSW", "Sydney", "Castle Hill", "(02) 9899 6618", "https://eurowerke.com.au/", "/local-ev/eurowerke.png"),
  workshop("long-reef", "Long Reef Garage", "NSW", "Sydney", "Collaroy", "(02) 9981 1866", "https://longreefgarage.com.au/", "/local-ev/long-reef.jpg"),

  workshop("pma", "PMA Auto Works", "VIC", "Melbourne", "Ringwood", "(03) 8838 0594", "https://www.pmaautoworks.com.au/", "/local-ev/pma.jpg"),
  workshop("hybrid-fix", "Hybrid Fix Garage", "VIC", "Melbourne", "Pakenham", "0434 892 799", "https://hybridfixgarage.com/", "/local-ev/hybridfix.png"),
  workshop("nextphase", "NextPhase Onsite Auto", "VIC", "Melbourne", "Ferntree Gully", "0425 274 584", "https://www.nextphaseonsiteauto.com/", "/local-ev/nextphase.png"),

  workshop("newman", "Newman Mechanical", "QLD", "Brisbane", "Geebung", "(07) 3265 1415", "https://newmanmechanical.com.au/", "/local-ev/newman.jpg"),
  workshop("semcar", "SemCar Automotive", "QLD", "Brisbane", "Capalaba", "(07) 3823 5844", "https://semcarbrisbane.com/", "/local-ev/semcar.webp"),

  workshop("voltaic", "Voltaic Auto Electrical", "WA", "Perth", "Welshpool", "(08) 6454 9916", "https://voltaic.net.au/", "/local-ev/voltaic.webp"),
  workshop("insight", "Automotive Insight", "WA", "Perth", "Shenton Park", "0482 097 182", "https://automotiveinsight.com.au/ev-hybrid/", "/local-ev/insight.jpg"),

  workshop("shah", "Shah Automotive", "SA", "Adelaide", "Pooraka", "(08) 7077 0222", "https://www.shahautomotive.com.au/", "/local-ev/shah.jpg"),

  workshop("german", "German Automotive", "VIC", "Geelong", "Geelong West", "(03) 5222 2555", "https://germanautomotive.com.au/", "/local-ev/german.jpg"),
  workshop("mark-dodge", "Mark Dodge Motoring", "QLD", "Cairns", "Cairns", "(07) 4030 8000", "https://markdodge.com.au/", "/local-ev/markdodge.png"),
  workshop("cooper", "Cooper Automotive Hobart", "TAS", "Hobart", "Hobart", "(03) 6234 2288", "https://cooperautomotive.com.au/ev-hybrid/", "/local-ev/cooper.jpg"),
];

export function withLocalEvWorkshops(services: Service[]) {
  const premium = new Set(services.filter((item) => item.id.startsWith("local-ev-") && item.featured).map((item) => item.id));
  const rest = services.filter((item) => !item.id.startsWith("local-ev-"));
  return [...LOCAL_EV_WORKSHOPS.map((item) => (premium.has(item.id) ? { ...item, featured: true } : item)), ...rest];
}
