import type { Service } from "@/lib/market/types";

function workshop(
  slug: string,
  name: string,
  state: string,
  city: string,
  suburb: string,
  website: string,
): Service {
  return {
    id: `repco-${slug}`,
    name,
    serviceType: "Mechanical",
    state,
    city,
    suburb,
    radiusKm: 0,
    note: `${name} is an independent workshop in ${suburb}. They service electric and hybrid vehicles and have their own website.`,
    photos: [`/repco/${slug}.jpg`],
    featured: false,
    phone: "",
    email: "",
    website,
  };
}

/** One ad per Repco NexDrive workshop, each with that business's own site. Preview only until approved. */
export const REPCO_EV_WORKSHOPS: Service[] = [
  workshop("maryborough-service-centre", "Maryborough Service Centre", "QLD", "Maryborough", "Maryborough", "https://www.maryboroughservicecentre.repcoservice.net/"),
  workshop("marjac-automotive", "Marjac Automotive", "QLD", "Sunshine Coast", "Alexandra Headland", "https://www.marjac.repcoservice.net/"),
  workshop("tamborine-mountain-auto-clinic", "Tamborine Mountain Auto Clinic", "QLD", "Tamborine Mountain", "North Tamborine", "https://www.tamborinemountainautoclinic.repcoservice.net/"),
  workshop("port-adelaide-auto-repairs", "Port Adelaide Auto Repairs", "SA", "Adelaide", "Port Adelaide", "https://www.portadelaideauto.repcoservice.net/"),
  workshop("carrington-street-auto-repairs", "Carrington Street Auto Repairs", "SA", "Adelaide", "Adelaide", "https://www.carringtonst.repcoservice.net/"),
  workshop("west-car-clinic", "West Car Clinic", "SA", "Adelaide", "Ridgehaven", "https://www.westcarclinic.repcoservice.net/"),
  workshop("d-d-mechanical-4wd", "D & D Mechanical & 4WD", "SA", "Goolwa", "Goolwa", "https://www.danddmechanicaland4wd.repcoservice.net/"),
  workshop("renmark-auto-service", "Renmark Auto Service", "SA", "Renmark", "Renmark", "https://www.renmarkauto.repcoservice.net/"),
  workshop("allpoint-automotive", "Allpoint Automotive", "VIC", "Melbourne", "Tullamarine", "https://www.allpointautomotive.repcoservice.net/"),
  workshop("temby-auto-service", "Temby Auto Service", "VIC", "Melbourne", "Eltham", "https://www.tembyauto.repcoservice.net/"),
  workshop("auto-care-ocean-grove", "Auto Care Ocean Grove", "VIC", "Geelong", "Ocean Grove", "https://www.autocareoceangrove.repcoservice.net/"),
  workshop("j-f-motors", "J & F Motors", "VIC", "Melbourne", "Richmond", "https://www.jfmotors.repcoservice.net/book"),
  workshop("de-jonge-mechanical-repairs", "De Jonge Mechanical Repairs", "WA", "Albany", "Albany", "https://www.dejongemechanical.repcoservice.net/"),
  workshop("schneider-mechanical-tyre-centre", "Schneider Mechanical & Tyre Centre", "WA", "Perth", "Dianella", "https://www.schneidermtc.repcoservice.net/"),
];

export function withRepcoWorkshops(services: Service[]) {
  const premium = new Set(services.filter((item) => item.id.startsWith("repco-") && item.featured).map((item) => item.id));
  const rest = services.filter((item) => !item.id.startsWith("repco-"));
  return [...REPCO_EV_WORKSHOPS.map((item) => (premium.has(item.id) ? { ...item, featured: true } : item)), ...rest];
}
