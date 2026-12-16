import assert from "node:assert/strict";
import test from "node:test";
import { carTitle, parseVehiclePath, partTitle, searchPaths, sitemapXml } from "./search-pages.ts";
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
    "/cars/sydney",
    "/cars/tesla",
    "/cars/tesla/model-3-rwd",
    "/cars/tesla/model-3-rwd/nsw",
    "/cars/tesla/model-3-rwd/sydney",
    "/cars/tesla/nsw",
    "/cars/tesla/sydney",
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

test("an e-bike does not get a page", () => {
  const paths = searchPaths({
    cars: [car({ id: "ebike-1", ebike: true, make: "Stark", model: "eBike", state: "QLD" })],
    parts: [{ id: "p1", title: "Battery", make: "BYD", model: "Atto 3", year: "2023", state: "VIC", city: "Melbourne", price: 1, description: "", photos: [], featured: false } satisfies Part],
    services: [{ id: "s1", name: "Shop", serviceType: "Mechanical", state: "WA", city: "Perth", note: "", photos: [], featured: false, phone: "", email: "", website: "" } as Service],
  });
  assert.ok(!paths.some((path) => path.startsWith("/ebikes")));
  assert.ok(!paths.some((path) => path.startsWith("/cars/")));
  assert.ok(paths.includes("/parts/byd/atto-3/vic"));
  assert.ok(paths.includes("/parts/melbourne"));
  assert.ok(paths.includes("/parts/byd/melbourne"));
  assert.ok(paths.includes("/workshops/perth"));
});

test("a search address reads back as make, model and state", () => {
  assert.deepEqual(parseVehiclePath("tesla/model-3-rwd/nsw"), { make: "tesla", model: "model-3-rwd", state: "nsw" });
  assert.deepEqual(parseVehiclePath("tesla/sydney"), { make: "tesla", city: "sydney" });
  assert.deepEqual(parseVehiclePath("brisbane"), { city: "brisbane" });
  assert.equal(parseVehiclePath("tesla/model-3/extra/nsw"), null);
});

test("a Tesla Model Y search uses one Australia page", () => {
  const listed = car({ model: "Model Y Long Range", state: "QLD", city: "Gold Coast", year: 2022, km: 63000, price: 45900 });
  const paths = searchPaths({ cars: [listed], parts: [], services: [] });
  assert.ok(paths.includes("/cars/tesla/model-y"));
  assert.ok(paths.includes("/cars/tesla/model-y/qld"));
  assert.ok(paths.includes("/cars/tesla/model-y-long-range"));
  assert.equal(carTitle({ make: "tesla", model: "model-y" }, [listed]), "Tesla Model Y for sale in Australia");
  assert.equal(carTitle({ make: "tesla", model: "model-y-long-range", state: "qld" }, [listed]), "Tesla Model Y for sale in Queensland");
});

test("the page name uses the listing spelling", () => {
  assert.equal(carTitle({ make: "tesla", model: "model-3-rwd", state: "nsw" }, [car({})]), "Used Tesla Model 3 RWD for sale in New South Wales");
  assert.equal(carTitle({ make: "tesla", city: "sydney" }, [car({})]), "Used Tesla electric and hybrid vehicles for sale in Sydney");
  assert.equal(carTitle({ city: "brisbane" }, []), "Used electric and hybrid vehicles for sale in Brisbane");
});

test("a repaired write-off gets its own page", () => {
  const paths = searchPaths({
    cars: [car({ writeoff: true, state: "QLD", city: "Brisbane" })],
    parts: [],
    services: [],
  });
  assert.ok(paths.includes("/cars/repaired-write-off"));
  assert.ok(paths.includes("/cars/repaired-write-off/qld"));
  assert.ok(paths.includes("/cars/repaired-write-off/brisbane"));
  assert.ok(!searchPaths({ cars: [car({ writeoff: false })], parts: [], services: [] }).includes("/cars/repaired-write-off"));
  assert.deepEqual(parseVehiclePath("repaired-write-off"), { writeoff: true });
  assert.deepEqual(parseVehiclePath("repaired-write-off/brisbane"), { writeoff: true, city: "brisbane" });
  assert.equal(carTitle({ writeoff: true }, []), "Repaired write-off electric and hybrid vehicles for sale in Australia");
});

test("a make page is named for the search", () => {
  const part = { id: "p1", title: "Motor", make: "Tesla", model: "Model 3", year: "2020", state: "ACT", city: "Fyshwick", price: 0, description: "", photos: [], featured: false } satisfies Part;
  assert.equal(partTitle({ make: "tesla" }, [part]), "Tesla parts");
  assert.equal(partTitle({ make: "tesla", model: "model-3" }, [part]), "Tesla Model 3 parts");
});

test("sitemap xml lists each address once", () => {
  const xml = sitemapXml(["/", "/cars/tesla"]);
  assert.match(xml, /https:\/\/www\.ev-rescue-au\.com\.au\/</);
  assert.match(xml, /https:\/\/www\.ev-rescue-au\.com\.au\/cars\/tesla</);
});
