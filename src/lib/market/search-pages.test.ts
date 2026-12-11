import assert from "node:assert/strict";
import test from "node:test";
import { carTitle, parseVehiclePath, searchPaths, sitemapXml } from "./search-pages.ts";
import type { Car, Part, Service } from "./types.ts";

function car(patch: Partial<Car>): Car {
  return {
    id: "ev-1",
    make: "Tesla",
    model: "Model 3 RWD",
    year: 2022,
    km: 1000,
    price: 30000,
    state: "NSW",
    city: "Sydney",
    writeoff: false,
    seller: "Private",
    note: "",
    featured: false,
    photos: [],
    ...patch,
  };
}

test("live make, model and state each get a page", () => {
  const paths = searchPaths({
    cars: [car({})],
    parts: [],
    services: [],
  });
  assert.deepEqual(paths, [
    "/cars/nsw",
    "/cars/tesla",
    "/cars/tesla/model-3-rwd",
    "/cars/tesla/model-3-rwd/nsw",
    "/cars/tesla/nsw",
  ]);
});

test("a held ad does not create a page", () => {
  const paths = searchPaths({
    cars: [car({ review: "pending" })],
    parts: [],
    services: [],
  });
  assert.deepEqual(paths, []);
});

test("an e-bike stays off the car pages", () => {
  const paths = searchPaths({
    cars: [car({ id: "ebike-1", ebike: true, make: "Stark", model: "eBike", state: "QLD" })],
    parts: [{ id: "p1", title: "Battery", make: "BYD", model: "Atto 3", year: "2023", state: "VIC", city: "Melbourne", price: 1, description: "", photos: [], featured: false } satisfies Part],
    services: [{ id: "s1", name: "Shop", serviceType: "Mechanical", state: "WA", city: "Perth", note: "", photos: [], featured: false, phone: "", email: "", website: "" } as Service],
  });
  assert.ok(paths.includes("/ebikes/stark"));
  assert.ok(paths.includes("/ebikes/qld"));
  assert.ok(!paths.some((path) => path.startsWith("/cars/")));
  assert.ok(paths.includes("/parts/byd/atto-3/vic"));
  assert.ok(paths.includes("/workshops/wa"));
});

test("a search address reads back as make, model and state", () => {
  assert.deepEqual(parseVehiclePath("tesla/model-3-rwd/nsw"), { make: "tesla", model: "model-3-rwd", state: "nsw" });
  assert.deepEqual(parseVehiclePath("nsw"), { state: "nsw" });
  assert.equal(parseVehiclePath("tesla/model-3/extra/nsw"), null);
});

test("the page name uses the listing spelling", () => {
  const title = carTitle({ make: "tesla", model: "model-3-rwd", state: "nsw" }, [car({})]);
  assert.equal(title, "Used Tesla Model 3 RWD for sale in New South Wales");
});

test("sitemap xml lists each address once", () => {
  const xml = sitemapXml(["/", "/cars/tesla"]);
  assert.match(xml, /https:\/\/www\.ev-rescue-au\.com\.au\/</);
  assert.match(xml, /https:\/\/www\.ev-rescue-au\.com\.au\/cars\/tesla</);
});
