import type { Car } from "@/lib/market/types";

/** Cars taken from live dealer ads. Phone, website and photos come from that ad. Preview only. */
export const LISTED_CARS: Car[] = [
  {
        id: "listed-bne-hy-3",
        make: "GWM",
        model: "Haval H6 Hybrid",
        year: 2023,
        km: 93990,
        price: 24888,
        state: "QLD",
        city: "Brisbane",
        writeoff: false,
        seller: "Dealer",
        note: "Used white Lux hybrid SUV, stock 1116195, listed at 5.2 L/100 km, 1020 Ipswich Rd, Moorooka. Listed by Salters Cars Moorooka. Phone and website are from that ad.",
        featured: false,
        photos: ["/listed-cars/bne-hy-3-1.jpg","/listed-cars/bne-hy-3-2.jpg","/listed-cars/bne-hy-3-3.jpg"],
        drive: "hybrid",
        contactName: "Salters Cars Moorooka",
        contactPhone: "(07) 3520 0905",
        website: "https://www.salterscars.com.au/cars/used-white-2023-gwm-haval-h6-1116195",
      },
  {
        id: "listed-gc-ev-2",
        make: "Kia",
        model: "EV5",
        year: 2024,
        km: 2101,
        price: 53429,
        state: "QLD",
        city: "Gold Coast",
        writeoff: false,
        seller: "Dealer",
        note: "Used white Earth electric SUV, stock 138755, 292 Southport Nerang Rd, Ashmore. Listed by Frizelle Sunshine Ashmore. Phone and website are from that ad.",
        featured: false,
        photos: ["/listed-cars/gc-ev-2-1.jpg","/listed-cars/gc-ev-2-2.jpg","/listed-cars/gc-ev-2-3.jpg"],
        drive: "electric",
        contactName: "Frizelle Sunshine Ashmore",
        contactPhone: "(07) 5582 7777",
        website: "https://www.frizellesunshine.com.au/cars/used-white-2024-kia-ev5-138755",
      },
  {
        id: "listed-gc-ev-3",
        make: "Volvo",
        model: "XC40 Recharge",
        year: 2023,
        km: 47537,
        price: 42490,
        state: "QLD",
        city: "Gold Coast",
        writeoff: false,
        seller: "Dealer",
        note: "Used white twin-motor pure electric SUV, stock 141215, 62 High St, Southport. Listed by Audi Centre Gold Coast. Phone and website are from that ad.",
        featured: false,
        photos: ["/listed-cars/gc-ev-3-1.jpg","/listed-cars/gc-ev-3-2.jpg","/listed-cars/gc-ev-3-3.jpg"],
        drive: "electric",
        contactName: "Audi Centre Gold Coast",
        contactPhone: "(07) 5583 8840",
        website: "https://www.geelygoldcoast.com.au/cars/used-white-2023-volvo-xc40-141215",
      }
];

export function withListedCars<T extends { id: string }>(cars: T[]) {
  const rest = cars.filter((car) => !car.id.startsWith("listed-"));
  return [...LISTED_CARS, ...rest];
}
