import assert from "node:assert/strict";
import test from "node:test";
import { carListSchema, faqSchema, organizationSchema, workshopListSchema } from "./schema.ts";
import type { Car, Service } from "./types.ts";

test("business label uses only the public name and email", () => {
  const data = organizationSchema();
  assert.equal(data.name, "EV Rescue Australia");
  assert.equal(data.email, "admin@ev-rescue-au.com.au");
  assert.equal("telephone" in data, false);
});

test("a car label repeats the name and price, not the seller", () => {
  const car = {
    id: "ev-1",
    make: "Tesla",
    model: "Model 3",
    year: 2022,
    km: 1000,
    price: 30000,
    state: "QLD",
    city: "Brisbane",
    writeoff: true,
    seller: "Private",
    note: "secret",
    featured: false,
    photos: ["data:image/png;base64,abc"],
    contactEmail: "seller@example.com",
  } satisfies Car;
  const list = carListSchema("Used Tesla in Brisbane", [car], "/cars");
  const item = list?.itemListElement[0].item as { name: string; offers: { price: number }; image?: string; contactEmail?: string };
  assert.equal(item.name, "2022 Tesla Model 3");
  assert.equal(item.offers.price, 30000);
  assert.equal(item.image, undefined);
  assert.equal(JSON.stringify(list).includes("seller@example.com"), false);
  assert.equal(JSON.stringify(list).includes("secret"), false);
});

test("a workshop label has the name and city, not the phone", () => {
  const service = {
    id: "s1",
    name: "Brisbane EV",
    serviceType: "Mechanical",
    state: "QLD",
    city: "Brisbane",
    note: "",
    photos: [],
    featured: false,
    phone: "0400000000",
    email: "shop@example.com",
  } satisfies Service;
  const list = workshopListSchema("Workshops in Brisbane", [service]);
  const text = JSON.stringify(list);
  assert.match(text, /Brisbane EV/);
  assert.match(text, /Brisbane/);
  assert.equal(text.includes("0400000000"), false);
  assert.equal(text.includes("shop@example.com"), false);
});

test("faq labels match the questions", () => {
  const data = faqSchema([{ question: "Why?", answer: "Because." }]);
  assert.equal(data.mainEntity[0].name, "Why?");
  assert.equal(data.mainEntity[0].acceptedAnswer.text, "Because.");
});
