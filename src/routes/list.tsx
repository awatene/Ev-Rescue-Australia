import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Charging } from "@/components/charging";
import { Shell } from "@/components/shell";
import { PhotoPicker } from "@/components/photo-picker";
import { useMarket } from "@/components/market-provider";
import { ALL_CITIES, ALL_STATES, ALL_SUBURBS, AUSTRALIA_WIDE, CITIES, E_MOTO_MAKES, FEATURED_OFFERS, MAKES, MODELS_BY_MAKE, STATES, YEARS, isNationwide, placeLine, plateClass, plateFont, plateName, servicePlace, stateName, vehicleName } from "@/lib/market/data";
import { CAR_FEATURE_GROUPS, knownCarFeatures } from "@/lib/market/car-features";
import { loadListing } from "@/lib/market/listings";
import { packPhotos } from "@/lib/market/images";
import { offensiveLanguage } from "@/lib/market/moderate";
import { notifyAdmin } from "@/lib/market/notify";
import { checkVehiclePhoto } from "@/lib/market/photo-check";
import { readState } from "@/lib/market/store";
import type { Car, Draft, Part, Service, ServiceType, User } from "@/lib/market/types";

export const Route = createFileRoute("/list")({
  validateSearch: (search: Record<string, unknown>): { edit?: string } => {
    const edit = typeof search.edit === "string" ? search.edit : "";
    return /^(car|part|service):[\w-]+$/.test(edit) ? { edit } : {};
  },
  component: ListPage,
});

type ListForm = {
  type: "" | "ev" | "parts" | "service" | "mobile" | "panel" | "charger" | "battery" | "ebike";
  drive: "" | "Electric" | "Hybrid";
  make: string;
  model: string;
  year: string;
  state: string;
  city: string;
  registration: string;
  km: string;
  price: string;
  vin: string;
  description: string;
  writeoff: boolean;
  feature: boolean;
  extra: string;
  lookedUp: boolean;
  lookupNote: string;
  batteryNote: string;
  partMake: string;
  partModel: string;
  partYear: string;
  partState: string;
  partCity: string;
  partDesc: string;
  partPrice: string;
  partKind: "" | "Used Parts" | "New parts";
  svcName: string;
  svcType: "" | ServiceType;
  svcState: string;
  svcCity: string;
  svcSuburb: string;
  svcRadius: number;
  svcNote: string;
  svcWebsite: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  photos: string[];
  features: string[];
  area: "Australia Wide" | "State" | "Suburb";
};

const fieldClass = "min-h-11 w-full rounded-md border border-border bg-bg px-3 text-sm";

function isServiceListing(type: ListForm["type"]) {
  return type === "service" || type === "mobile" || type === "panel" || type === "charger" || type === "battery";
}

function blankForm(user: User): ListForm {
  return {
    type: "ev",
    drive: "",
    make: "",
    model: "",
    year: "",
    state: "",
    city: "",
    registration: "",
    km: "",
    price: "",
    vin: "",
    description: "",
    writeoff: false,
    feature: false,
    extra: "",
    lookedUp: false,
    lookupNote: "",
    batteryNote: "",
    partMake: "",
    partModel: "",
    partYear: "",
    partState: "",
    partCity: "",
    partDesc: "",
    partPrice: "",
    partKind: "",
    svcName: "",
    svcType: "",
    svcState: "",
    svcCity: "",
    svcSuburb: "",
    svcRadius: 50,
    svcNote: "",
    svcWebsite: "",
    contactName: user.name,
    contactEmail: user.email,
    contactPhone: user.phone,
    photos: [],
    features: [],
    area: "Australia Wide",
  };
}

function applyDraft(base: ListForm, draft: Draft): ListForm {
  const next: ListForm = { ...base, photos: draft.photos };
  (Object.keys(base) as (keyof ListForm)[]).forEach((key) => {
    if (key === "photos" || key === "features") return;
    const value = draft.values[key];
    if (typeof next[key] === "boolean" && typeof value === "boolean") {
      (next[key] as boolean) = value;
    } else if (typeof next[key] === "string" && typeof value === "string") {
      (next[key] as string) = value;
    }
  });
  next.features = knownCarFeatures(typeof draft.values.features === "string" ? draft.values.features.split("|") : []);
  return next;
}

function areaFrom(state: string, city: string, suburb = ""): ListForm["area"] {
  if (!state || state === AUSTRALIA_WIDE || state === ALL_STATES) return "Australia Wide";
  if ((suburb && suburb !== ALL_SUBURBS) || (city && city !== ALL_CITIES)) return "Suburb";
  return "State";
}

function stateOk(value: string) {
  return Boolean(value) && !isNationwide(value);
}

function placeOk(value: string) {
  return Boolean(value) && value !== ALL_CITIES && value !== ALL_SUBURBS;
}

function owned(email: string | undefined, userEmail: string) {
  return Boolean(email) && email!.trim().toLowerCase() === userEmail.trim().toLowerCase();
}

function formFromAd(edit: string, cars: Car[], parts: Part[], services: Service[], user: User): ListForm | null {
  const [kind, id] = edit.split(":");
  const base = blankForm(user);
  if (kind === "car") {
    const car = cars.find((item) => item.id === id && (owned(item.ownerEmail, user.email) || owned(item.contactEmail, user.email)));
    if (!car) return null;
    return {
      ...base,
      type: id.startsWith("ebike-") ? "ebike" : "ev",
      drive: car.drive === "hybrid" || car.specs?.drive === "hybrid" ? "Hybrid" : "Electric",
      make: car.make,
      model: car.model,
      year: car.year ? String(car.year) : "",
      state: car.state,
      city: car.city,
      registration: car.registration || "",
      km: car.km ? String(car.km) : "",
      price: car.price ? String(car.price) : "",
      vin: car.vin || "",
      description: car.note === "Newly listed vehicle." ? "" : car.note,
      writeoff: car.writeoff,
      feature: car.featured,
      extra: car.specs?.extra || "",
      photos: car.photos,
      features: knownCarFeatures(car.specs?.features),
      contactName: car.contactName || user.name,
      contactEmail: car.contactEmail || user.email,
      contactPhone: car.contactPhone || user.phone,
      area: areaFrom(car.state, car.city),
    };
  }
  if (kind === "part") {
    const part = parts.find((item) => item.id === id && (owned(item.ownerEmail, user.email) || owned(item.contactEmail, user.email)));
    if (!part) return null;
    return {
      ...base,
      type: "parts",
      partMake: part.make,
      partModel: part.model,
      partYear: part.year,
      partState: part.state,
      partCity: part.city,
      partPrice: part.price ? String(part.price) : "",
      partKind: part.condition === "new" ? "New parts" : "Used Parts",
      partDesc: part.description,
      feature: part.featured,
      photos: part.photos,
      contactName: part.contactName || user.name,
      contactEmail: part.contactEmail || user.email,
      contactPhone: part.contactPhone || user.phone,
      area: areaFrom(part.state, part.city),
    };
  }
  const service = services.find((item) => item.id === id && (owned(item.ownerEmail, user.email) || owned(item.email, user.email)));
  if (!service || kind !== "service") return null;
  return {
    ...base,
    type: service.serviceType === "Charger" ? "charger" : service.serviceType === "Battery" ? "battery" : service.mobile ? "mobile" : service.serviceType === "Panel" ? "panel" : "service",
    svcName: service.name,
    svcType: service.serviceType,
    svcState: service.state,
    svcCity: service.city,
    svcSuburb: service.suburb || "",
    svcRadius: service.radiusKm ?? 50,
    svcNote: service.note === "Newly listed workshop." || service.note === "Panel and paint." || service.note === "Home charger installer." || service.note === "Battery inspection." || service.note === "Pre-purchase and battery inspection." ? "" : service.note,
    svcWebsite: service.website || "",
    feature: service.featured,
    photos: service.photos,
    contactName: user.name,
    contactEmail: service.email || user.email,
    contactPhone: service.phone || user.phone,
    area: areaFrom(service.state, service.city, service.suburb || ""),
  };
}

function toDraft(form: ListForm): Draft {
  const values: Record<string, string | boolean> = {};
  (Object.keys(form) as (keyof ListForm)[]).forEach((key) => {
    if (key === "photos") return;
    const value = form[key];
    if (typeof value === "string" || typeof value === "boolean") values[key] = value;
  });
  values.features = form.features.join("|");
  return { savedAt: Date.now(), values, photos: form.photos };
}

function ListPage() {
  const { edit } = Route.useSearch();
  const { ready, user, cars, parts, services, setIntent, addCar, addPart, addService, saveDraft, clearDraft, setPendingPay } = useMarket();
  const navigate = useNavigate();
  const [form, setForm] = useState<ListForm | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [missed, setMissed] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [checking, setChecking] = useState(false);
  const [held, setHeld] = useState(false);
  const [vinWhy, setVinWhy] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [wasFeatured, setWasFeatured] = useState(false);
  const [missingAd, setMissingAd] = useState(false);
  const hydrated = useRef(false);
  const saveGen = useRef(0);
  const [remoteAd, setRemoteAd] = useState<{ car?: Car; part?: Part; service?: Service } | null>(null);
  const [remoteStatus, setRemoteStatus] = useState<"idle" | "loading" | "done">("idle");

  useEffect(() => {
    if (!edit) return;
    let cancel = false;
    setRemoteStatus("loading");
    void loadListing({ data: edit })
      .then((row) => {
        if (cancel) return;
        setRemoteAd(row);
        setRemoteStatus("done");
      })
      .catch(() => {
        if (cancel) return;
        setRemoteAd(null);
        setRemoteStatus("done");
      });
    return () => {
      cancel = true;
    };
  }, [edit]);

  useEffect(() => {
    if (!ready) return;
    if (!readState().user) {
      setIntent({ kind: "list" });
      void navigate({ to: "/login", replace: true });
    }
  }, [ready, user, navigate, setIntent]);

  useEffect(() => {
    if (!ready || !user || hydrated.current) return;
    if (edit) {
      const local = formFromAd(edit, cars, parts, services, user);
      const remote = remoteAd
        ? formFromAd(edit, remoteAd.car ? [remoteAd.car] : [], remoteAd.part ? [remoteAd.part] : [], remoteAd.service ? [remoteAd.service] : [], user)
        : null;
      const next = local ?? remote;
      if (!next) {
        if (remoteStatus === "done") {
          hydrated.current = true;
          setMissingAd(true);
        }
        return;
      }
      hydrated.current = true;
      setEditingId(edit.slice(edit.indexOf(":") + 1));
      setWasFeatured(next.feature);
      setForm(next);
      setStatus("Editing your ad");
      return;
    }
    hydrated.current = true;
    const draft = readState().draft;
    const base = blankForm(user);
    if (draft) {
      const next = applyDraft(base, draft);
      if (typeof draft.values.area !== "string") {
        const state = next.type === "parts" ? next.partState : isServiceListing(next.type) ? next.svcState : next.state;
        const city = next.type === "parts" ? next.partCity : isServiceListing(next.type) ? next.svcCity : next.city;
        next.area = areaFrom(state, city, next.svcSuburb);
      }
      setForm(next);
      setStatus("Draft restored");
    } else {
      setForm(base);
    }
  }, [ready, user, edit, cars, parts, services, remoteAd, remoteStatus]);

  useEffect(() => {
    if (!form || !user || editingId) return;
    const gen = saveGen.current;
    const timer = window.setTimeout(() => {
      if (gen !== saveGen.current) return;
      saveDraft(toDraft(form));
      setStatus((current) => (current === "Draft restored" ? current : "Draft saved"));
    }, 400);
    return () => window.clearTimeout(timer);
  }, [form, user, saveDraft, editingId]);

  if (!ready || !user || !form) {
    return (
      <Shell>
        <main className="mx-auto max-w-3xl px-4 py-10">
          {missingAd ? (
            <p className="text-sm text-muted">
              That ad could not be opened.{" "}
              <a href="/my-ads" className="font-semibold text-accent">
                Back to My ads
              </a>
            </p>
          ) : (
            <Charging label={edit ? "Loading your ad…" : "Loading your account…"} />
          )}
        </main>
      </Shell>
    );
  }

  const ad = form;
  const locationState = ad.type === "parts" ? ad.partState : isServiceListing(ad.type) ? ad.svcState : ad.state;
  const locationCity = ad.type === "parts" ? ad.partCity : isServiceListing(ad.type) ? ad.svcCity : ad.city;
  const areaShown = !locationState || locationState === AUSTRALIA_WIDE ? AUSTRALIA_WIDE : locationState;
  const suburbShown = !locationCity || locationCity === ALL_CITIES || locationCity === ALL_SUBURBS ? ALL_SUBURBS : locationCity;

  function applyArea(area: string) {
    const state = !area || area === AUSTRALIA_WIDE ? AUSTRALIA_WIDE : area;
    const nationwide = isNationwide(state);
    const areaMode: ListForm["area"] = nationwide ? "Australia Wide" : "State";
    if (ad.type === "parts") update({ area: areaMode, partState: state, partCity: ALL_CITIES });
    else if (isServiceListing(ad.type)) update({ area: areaMode, svcState: state, svcCity: ALL_CITIES, svcSuburb: ALL_SUBURBS });
    else update({ area: areaMode, state, city: ALL_CITIES });
  }

  function applySuburb(suburb: string) {
    const next = !suburb || suburb === ALL_SUBURBS ? ALL_SUBURBS : suburb;
    const city = next === ALL_SUBURBS ? ALL_CITIES : next;
    const areaMode: ListForm["area"] = next === ALL_SUBURBS ? "State" : "Suburb";
    if (ad.type === "parts") update({ area: areaMode, partCity: city });
    else if (isServiceListing(ad.type)) update({ area: areaMode, svcCity: city, svcSuburb: next === ALL_SUBURBS ? ALL_SUBURBS : next });
    else update({ area: areaMode, city });
  }
  const models = MODELS_BY_MAKE[form.make] ?? [];
  const partModels = MODELS_BY_MAKE[form.partMake] ?? [];

  function update(patch: Partial<ListForm>) {
    setForm((current) => (current ? { ...current, ...patch } : current));
    setStatus("");
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!form || !user || checking) return;
    void submitAd();
  }

  async function submitAd() {
    if (!form || !user) return;
    const area = form.area || "Australia Wide";
    const carState = area === "Australia Wide" ? (form.state === ALL_STATES ? ALL_STATES : AUSTRALIA_WIDE) : form.state;
    const carCity = area === "Suburb" ? form.city : ALL_CITIES;
    const partState = area === "Australia Wide" ? (form.partState === ALL_STATES ? ALL_STATES : AUSTRALIA_WIDE) : form.partState;
    const partCity = area === "Suburb" ? form.partCity : ALL_CITIES;
    const svcState = area === "Australia Wide" ? (form.svcState === ALL_STATES ? ALL_STATES : AUSTRALIA_WIDE) : form.svcState;
    const svcCity = area === "Suburb" ? form.svcCity : ALL_CITIES;
    const svcSuburb = area === "Suburb" ? form.svcSuburb : ALL_SUBURBS;
    const missing =
      form.type === "ev"
        ? [
            ["ev-state", area === "Australia Wide" || stateOk(carState), "State is required."],
            ["ev-drive", form.drive, "Choose electric or hybrid."],
            ["ev-make", form.make, "Make is required."],
            ["ev-model", form.model, "Model is required."],
            ["ev-year", form.year, "Year is required."],
            ["ev-city", area !== "Suburb" || placeOk(carCity), "City is required."],
          ]
        : form.type === "ebike"
          ? [
              ["ebike-make", form.make, "Make is required."],
              ["ebike-desc", form.description.trim(), "Describe your bike."],
              ["ev-year", form.year, "Year is required."],
              ["ev-state", area === "Australia Wide" || stateOk(carState), "State is required."],
              ["ev-city", area !== "Suburb" || placeOk(carCity), "City is required."],
            ]
        : form.type === "parts"
          ? [
              ["part-make", form.partMake, "Make is required."],
              ["part-model", form.partModel, "Model is required."],
              ["part-year", form.partYear, "Year is required."],
              ["part-state", area === "Australia Wide" || stateOk(partState), "State is required."],
              ["part-city", area !== "Suburb" || placeOk(partCity), "City is required."],
            ]
          : [
              ["svc-name", form.svcName.trim(), "Business name is required."],
              ["svc-type", form.svcType, "Service type is required."],
              ["svc-region", area === "Australia Wide" || (stateOk(svcState) && (area === "State" || (placeOk(svcCity) && placeOk(svcSuburb)))), "State, city and suburb are required."],
              ["svc-phone", form.contactPhone.trim(), "Phone is required."],
            ];
    const missedIds = missing.filter((item) => !item[1]).map((item) => item[0]);
    const nextErrors = missing.filter((item) => !item[1]).map((item) => item[2]);
    setErrors(nextErrors);
    setMissed(missedIds);
    const first = missedIds[0];
    if (first) {
      const field = document.getElementById(first);
      field?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (field instanceof HTMLSelectElement || field instanceof HTMLInputElement) field.focus();
      return;
    }
    setMissed([]);
    setHeld(false);
    setChecking(true);
    setStatus("Checking the ad…");

    const words = [
      form.description,
      form.extra,
      form.make,
      form.model,
      form.partDesc,
      form.svcName,
      form.svcNote,
      form.contactName,
    ].join(" ");
    if (offensiveLanguage(words)) {
      setChecking(false);
      setStatus("");
      setErrors(["Please remove the offensive language before this ad can be published."]);
      return;
    }

    let review: "pending" | undefined;
    const reasons: string[] = [];
    const email = user.email.toLowerCase();
    const same = (owner?: string, contact?: string) => owner?.toLowerCase() === email || contact?.toLowerCase() === email;
    const carId = form.type === "ebike" && !editingId ? "" : editingId;
    const ownedCars = cars.filter((car) => same(car.ownerEmail, car.contactEmail));
    const ownedParts = parts.filter((part) => same(part.ownerEmail, part.contactEmail));
    const ownedServices = services.filter((service) => same(service.ownerEmail, service.email));
    const existing =
      form.type === "parts"
        ? ownedParts.find((part) => part.id === editingId)
        : isServiceListing(form.type)
          ? ownedServices.find((service) => service.id === editingId)
          : ownedCars.find((car) => car.id === (editingId || carId));
    const live = (status?: "pending" | "rejected" | "paused") => status !== "pending" && status !== "rejected";
    const alreadyLive = Boolean(existing) && live(existing?.review);
    const photosChanged = !existing || form.photos.length !== existing.photos.length || form.photos.some((photo, index) => photo !== existing.photos[index]);
    const otherLive =
      ownedCars.some((car) => car.id !== existing?.id && live(car.review)) ||
      ownedParts.some((part) => part.id !== existing?.id && live(part.review)) ||
      ownedServices.some((service) => service.id !== existing?.id && live(service.review));
    if (!alreadyLive && !otherLive) {
      review = "pending";
      reasons.push("First ad from this account.");
    }
    if (photosChanged) {
      const used = new Set(
        [...cars, ...parts, ...services]
          .filter((item) => item.id !== existing?.id)
          .flatMap((item) => item.photos)
          .filter((photo) => photo.length > 20),
      );
      if (form.photos.some((photo) => used.has(photo))) {
        review = "pending";
        reasons.push("A photo matches another ad.");
      }
    }
    if (photosChanged && (form.type === "ev" || form.type === "ebike") && review !== "pending") {
      const photo = await checkVehiclePhoto(form.photos, form.type === "ebike" ? "bike" : "car");
      if (photo === "unsure") {
        review = "pending";
        reasons.push("The photo check was not sure this is the right vehicle or bike.");
      }
    }
    setChecking(false);
    setStatus("");

    saveGen.current += 1;

    const seller = user.role === "dealer" ? "Dealer" : "Private";
    const id = editingId || `${form.type}-${Date.now()}`;
    const featured = FEATURED_OFFERS ? (wasFeatured ? form.feature : false) : false;
    const payForFeature = FEATURED_OFFERS && form.feature && !wasFeatured;
    const photos = await packPhotos(form.photos);
    if (form.type === "ev" || form.type === "ebike") {
      const extra = form.extra.trim();
      const drive = form.drive === "Hybrid" ? "hybrid" : "electric";
      const specs = {
        make: form.make,
        model: form.model,
        year: form.year,
        motor: "",
        battery: "",
        range: "",
        vin: form.type === "ev" ? form.vin || undefined : undefined,
        extra: extra || undefined,
        drive,
        features: form.type === "ev" ? knownCarFeatures(form.features) : undefined,
      };
      addCar({
        id,
        make: form.type === "ebike" ? form.make.trim() || "eBike" : form.make,
        model: form.model.trim() || (form.type === "ebike" ? "eBike" : form.model),
        year: Number(form.year),
        km: Number(form.km) || 0,
        price: Number(form.price) || 0,
        state: carState,
        city: carCity,
        registration: form.type === "ev" ? form.registration.trim().toUpperCase() || undefined : undefined,
        writeoff: form.type === "ev" ? form.writeoff : false,
        seller,
        note: form.description.trim() || (form.type === "ebike" ? "Newly listed eBike." : "Newly listed vehicle."),
        featured,
        vin: form.type === "ev" ? form.vin || undefined : undefined,
        photos,
        specs,
        drive,
        contactName: form.contactName,
        contactEmail: form.contactEmail,
        ownerEmail: user.email,
        ebike: form.type === "ebike",
        review,
      });
    } else if (form.type === "parts") {
      const title = form.partDesc.trim() || `${form.partYear} ${form.partMake} ${form.partModel}`.trim();
      addPart({
        id,
        title,
        make: form.partMake,
        model: form.partModel,
        year: form.partYear,
        state: partState,
        city: partCity,
        price: Number(form.partPrice) || 0,
        description: [form.partDesc.trim(), form.batteryNote].filter(Boolean).join("\n\n"),
        condition: "used",
        photos,
        featured,
        contactName: form.contactName,
        contactEmail: form.contactEmail,
        ownerEmail: user.email,
        review,
      });
    } else {
      addService({
        id,
        name: form.svcName.trim(),
        serviceType: form.type === "charger" ? "Charger" : form.type === "panel" ? "Panel" : form.type === "battery" ? "Battery" : form.svcType || "Mechanical",
        state: svcState,
        city: svcCity,
        suburb: svcSuburb,
        radiusKm: form.svcRadius,
        note: form.svcNote.trim() || (form.type === "charger" ? "Home charger installer." : form.type === "panel" ? "Panel and paint." : form.type === "battery" ? "Pre-purchase and battery inspection." : "Newly listed workshop."),
        photos,
        featured,
        phone: form.contactPhone.trim(),
        email: form.contactEmail.trim() || user.email,
        website: form.svcWebsite.trim() || undefined,
        mobile: form.type === "mobile",
        ownerEmail: user.email,
        review,
      });
    }

    clearDraft();
    hydrated.current = true;
    if (review === "pending") {
      const title =
        form.type === "parts"
          ? form.partDesc.trim() || `${form.partYear} ${form.partMake} ${form.partModel}`.trim()
          : isServiceListing(form.type)
            ? form.svcName.trim()
            : vehicleName({ year: form.year, make: form.make, model: form.model });
      const place =
        form.type === "parts"
          ? placeLine(form.partCity, form.partState)
          : isServiceListing(form.type)
            ? servicePlace({ suburb: form.svcSuburb, city: form.svcCity, state: form.svcState })
            : placeLine(form.city, form.state);
      const kind = form.type === "parts" ? "part" : isServiceListing(form.type) ? "service" : "car";
      const root = window.location.pathname.replace(/\/list\/?$/, "");
      const link = `${window.location.origin}${root}/admin?open=${encodeURIComponent(`${kind}:${id}`)}`;
      notifyAdmin({
        subject: "EV Rescue: held ad to check",
        email: user.email,
        message: [
          "A held ad is waiting on Check ads.",
          "",
          "Open the ad and sign in as admin@ev-rescue-au.com.au:",
          link,
          "",
          `Type: ${form.type}`,
          `Title: ${title}`,
          `Place: ${place}`,
          `Seller: ${form.contactName || user.name}`,
          `Seller email: ${user.email}`,
          `Ad id: ${id}`,
          `Photos: ${form.photos.length}`,
          `Why it was held: ${reasons.join(" ") || "Needs a check."}`,
        ].join("\n"),
      });
      setHeld(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (payForFeature) {
      const kind = form.type === "parts" ? "part" : isServiceListing(form.type) ? "service" : "car";
      setPendingPay({ kind, id });
      void navigate({ to: "/pay" });
      return;
    }
    if (editingId || form.type === "ebike") {
      void navigate({ to: "/my-ads" });
      return;
    }
    if (form.type === "ev") {
      void navigate({ to: "/cars", search: { state: form.state, drive: form.drive === "Hybrid" ? "hybrid" : "electric", notice: "listed" } });
      return;
    }
    if (form.type === "parts") {
      void navigate({ to: "/parts", search: { state: form.partState, make: form.partMake, model: form.partModel, condition: "used", notice: "listed" } });
      return;
    }
    if (form.type === "charger") {
      void navigate({ to: "/chargers", search: { state: form.svcState, notice: "listed" } });
      return;
    }
    if (form.type === "battery") {
      void navigate({ to: "/battery-inspection", search: { state: form.svcState, notice: "listed" } });
      return;
    }
    if (form.type === "panel") {
      void navigate({ to: "/workshops", search: { state: form.svcState, trade: "panel", notice: "listed" } });
      return;
    }
    void navigate({
      to: "/workshops",
      search: { state: form.svcState, trade: form.svcType === "Panel" ? "panel" : "mechanical", notice: "listed" },
    });
  }

  return (
    <Shell>
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-3xl font-extrabold">{editingId ? "Edit your ad" : "Place a free ad"}</h1>
        {held ? (
          <div className="mt-4 rounded-md border border-accent bg-bg p-4 text-sm" role="status">
            <p>Your ad is pending review. Would you like to post another ad?</p>
            <button
              type="button"
              className="glow-hover mt-3 min-h-11 rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink"
              onClick={() => {
                if (!user) return;
                saveGen.current += 1;
                clearDraft();
                setHeld(false);
                setEditingId("");
                setWasFeatured(false);
                setErrors([]);
                setMissed([]);
                setStatus("");
                setForm(blankForm(user));
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              Post another ad
            </button>
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted">
            {editingId
              ? "Change the details or photos, then save. The same ad is updated."
              : "A basic ad is free. Drafts save on this device for 7 days."}
          </p>
        )}
        <p className="mt-2 min-h-5 text-sm text-accent" role="status">
          {status}
        </p>
        {errors.length ? (
          <ul className="mt-3 list-disc space-y-1 rounded-md border border-danger bg-bg p-3 pl-8 text-sm text-danger" role="alert">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        ) : null}
        <form className="mt-4 space-y-4" onSubmit={onSubmit}>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">What are you listing?</span>
            <select
              className={fieldClass}
              value={form.type}
              disabled={Boolean(editingId)}
              onChange={(event) => {
                const type = event.target.value as ListForm["type"];
                if (type === "charger") update({ type, svcType: "Charger" });
                else if (type === "panel") update({ type, svcType: "Panel" });
                else if (type === "battery") update({ type, svcType: "Battery" });
                else update({ type });
              }}
            >
              <option value="ev">Sell a car</option>
              {form.type === "ebike" ? <option value="ebike">E-Bikes</option> : null}
              <option value="parts">Parts</option>
              <option value="service">Service centres</option>
              <option value="mobile">Mobile services</option>
              <option value="panel">Panel and Paint</option>
              <option value="charger">Charging</option>
              <option value="battery">Pre-purchase and battery inspection</option>
            </select>
          </label>
          <Select id="ad-area" label="Area" value={areaShown} options={[AUSTRALIA_WIDE, ALL_STATES, ...STATES]} placeholder="" onChange={applyArea} />
          {isNationwide(areaShown) ? null : (
            <Select id="ad-suburb" label="Suburb" value={suburbShown} options={(CITIES[areaShown] ?? []).filter((item) => item !== ALL_SUBURBS)} placeholder={ALL_SUBURBS} onChange={applySuburb} />
          )}

          {form.type === "ev" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Select id="ev-drive" invalid={missed.includes("ev-drive") && !form.drive} label="Electric or Hybrid" value={form.drive} options={["Electric", "Hybrid"]} placeholder="Select" onChange={(drive) => update({ drive: drive === "Hybrid" ? "Hybrid" : "Electric" })} />
              <Select id="ev-make" invalid={missed.includes("ev-make") && !form.make} label="Make" value={form.make} options={MAKES} onChange={(make) => update({ make, model: "" })} />
              <Select id="ev-model" invalid={missed.includes("ev-model") && !form.model} label="Model" value={form.model} options={models} placeholder="Select model" onChange={(model) => update({ model })} />
              <Select id="ev-year" invalid={missed.includes("ev-year") && !form.year} label="Year" value={form.year} options={YEARS} onChange={(year) => update({ year })} />
              <label className="block text-sm sm:col-span-2">
                <span className="mb-1 block font-medium">Registration (optional)</span>
                <span className={`rego-plate mt-1 ${plateClass(form.state)}`}>
                  <input
                    aria-label="Registration"
                    value={form.registration}
                    maxLength={10}
                    autoComplete="off"
                    placeholder="ABC123"
                    style={{ fontSize: plateFont(form.registration || "ABC123") }}
                    onChange={(event) => update({ registration: event.target.value.toUpperCase() })}
                  />
                  {plateName(form.state) ? <span className="rego-legend">{plateName(form.state)}</span> : null}
                </span>
              </label>
              <label className="block text-sm sm:col-span-2">
                <span className="mb-1 flex flex-wrap items-center gap-2 font-medium">
                  VIN (optional)
                  <button
                    type="button"
                    className="rounded-md border border-border px-2 py-1 text-xs font-semibold text-accent"
                    onClick={() => setVinWhy((open) => !open)}
                  >
                    Why use VIN?
                  </button>
                </span>
                {vinWhy ? (
                  <p className="mb-2 text-sm text-muted">
                    A VIN lets a buyer check this exact car, including money owing and the accident report. You can leave it blank.
                  </p>
                ) : null}
                <input className={fieldClass} value={form.vin} maxLength={17} onChange={(event) => update({ vin: event.target.value.toUpperCase() })} />
              </label>
              <label className="block text-sm sm:col-span-2">
                <span className="mb-1 block font-medium">Add more information (optional)</span>
                <textarea
                  className="min-h-20 w-full rounded-md border border-border bg-bg px-3 py-2"
                  value={form.extra}
                  onChange={(event) => update({ extra: event.target.value })}
                />
              </label>
              <Field label="Kilometres (optional)" value={form.km} onChange={(km) => update({ km })} inputMode="numeric" />
              <Field label="Price AUD (optional)" value={form.price} onChange={(price) => update({ price })} inputMode="numeric" />
              <label className="block text-sm sm:col-span-2">
                <span className="mb-1 block font-medium">Description (optional)</span>
                <textarea className="min-h-24 w-full rounded-md border border-border bg-bg px-3 py-2" value={form.description} onChange={(event) => update({ description: event.target.value })} />
              </label>
              <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2">
                <input type="checkbox" checked={form.writeoff} onChange={(event) => update({ writeoff: event.target.checked })} />
                Tag this ad as a repaired write off
              </label>
              <fieldset className="sm:col-span-2">
                <legend className="text-sm font-medium">Specifications</legend>
                {CAR_FEATURE_GROUPS.map((group) => (
                  <div key={group.title} className="mt-3">
                    <p className="text-xs font-semibold tracking-wide text-muted uppercase">{group.title}</p>
                    <div className="mt-1 grid gap-1 sm:grid-cols-2">
                      {group.items.map((item) => (
                        <label key={item.id} className="flex min-h-11 items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={form.features.includes(item.id)}
                            onChange={() =>
                              update({
                                features: form.features.includes(item.id)
                                  ? form.features.filter((id) => id !== item.id)
                                  : [...form.features, item.id],
                              })
                            }
                          />
                          {item.label}
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </fieldset>
            </div>
          ) : null}

          {form.type === "ebike" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Select id="ebike-make" invalid={missed.includes("ebike-make") && !form.make} label="Make" value={form.make} options={[...E_MOTO_MAKES]} placeholder="Select make" onChange={(make) => update({ make })} />
              <label className="block text-sm sm:col-span-2">
                <span className="mb-1 block font-medium">Describe your bike</span>
                <textarea
                  id="ebike-desc"
                  className={`min-h-24 w-full rounded-md border bg-bg px-3 py-2 ${missed.includes("ebike-desc") && !form.description.trim() ? "border-danger" : "border-border"}`}
                  value={form.description}
                  onChange={(event) => update({ description: event.target.value })}
                />
              </label>
              <Select id="ev-year" invalid={missed.includes("ev-year") && !form.year} label="Year" value={form.year} options={YEARS} onChange={(year) => update({ year })} />
              <Field label="Hours (optional)" value={form.km} onChange={(km) => update({ km })} inputMode="numeric" />
              <Field label="Price AUD (optional)" value={form.price} onChange={(price) => update({ price })} inputMode="numeric" />
            </div>
          ) : null}

          {form.type === "parts" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Select id="part-make" invalid={missed.includes("part-make") && !form.partMake} label="Make" value={form.partMake} options={MAKES} onChange={(partMake) => update({ partMake, partModel: "" })} />
              <Select id="part-model" invalid={missed.includes("part-model") && !form.partModel} label="Model" value={form.partModel} options={partModels} placeholder="Select model" onChange={(partModel) => update({ partModel })} />
              <Select id="part-year" invalid={missed.includes("part-year") && !form.partYear} label="Year" value={form.partYear} options={YEARS} onChange={(partYear) => update({ partYear })} />
              <label className="block text-sm sm:col-span-2">
                <span className="mb-1 flex flex-wrap items-center gap-2 font-medium">
                  VIN (optional)
                  <button
                    type="button"
                    className="rounded-md border border-border px-2 py-1 text-xs font-semibold text-accent"
                    onClick={() => setVinWhy((open) => !open)}
                  >
                    Why use VIN?
                  </button>
                </span>
                {vinWhy ? (
                  <p className="mb-2 text-sm text-muted">
                    A VIN helps a buyer match the part to the exact car. You can leave it blank.
                  </p>
                ) : null}
                <input className={fieldClass} value={form.vin} maxLength={17} onChange={(event) => update({ vin: event.target.value.toUpperCase() })} />
              </label>
              <Field label="Price AUD (optional)" value={form.partPrice} onChange={(partPrice) => update({ partPrice })} inputMode="numeric" />
              <label className="block text-sm sm:col-span-2">
                <span className="mb-1 block font-medium">Description (optional)</span>
                <textarea className="min-h-24 w-full rounded-md border border-border bg-bg px-3 py-2" value={form.partDesc} onChange={(event) => update({ partDesc: event.target.value })} />
              </label>
            </div>
          ) : null}

          {isServiceListing(form.type) ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm sm:col-span-2">
                <span className="mb-1 block font-medium">Business name</span>
                <input id="svc-name" className={`${fieldClass} ${missed.includes("svc-name") && !form.svcName.trim() ? "border-danger ring-2 ring-danger" : ""}`} value={form.svcName} onChange={(event) => update({ svcName: event.target.value })} />
              </label>
              {form.type === "charger" || form.type === "panel" || form.type === "battery" ? null : (
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Service type</span>
                <select id="svc-type" className={`${fieldClass} ${missed.includes("svc-type") && !form.svcType ? "border-danger ring-2 ring-danger" : ""}`} value={form.svcType} aria-invalid={missed.includes("svc-type") && !form.svcType} onChange={(event) => update({ svcType: event.target.value as ListForm["svcType"] })}>
                  <option value="">Select…</option>
                  <option value="Mechanical">Mechanical</option>
                  <option value="Panel">Panel</option>
                  <option value="Both">Both</option>
                </select>
              </label>
              )}
              <Field label="Email" value={form.contactEmail} onChange={(contactEmail) => update({ contactEmail })} />
              <Field id="svc-phone" invalid={missed.includes("svc-phone") && !form.contactPhone.trim()} label="Phone number" value={form.contactPhone} onChange={(contactPhone) => update({ contactPhone })} />
              <Field label="Website address" value={form.svcWebsite} onChange={(svcWebsite) => update({ svcWebsite })} />
              <label className="block text-sm sm:col-span-2">
                <span className="mb-1 block font-medium">Notes (optional)</span>
                <textarea className="min-h-24 w-full rounded-md border border-border bg-bg px-3 py-2" value={form.svcNote} onChange={(event) => update({ svcNote: event.target.value })} />
              </label>
            </div>
          ) : null}

          <PhotoPicker photos={form.photos} onChange={(photos) => update({ photos })} />
          {form.type === "ev" || form.type === "ebike" ? (
            <p className="text-sm text-muted">A clear photo of the whole vehicle is approved straight away. A blurry, tiny or unrelated picture is sent to be checked.</p>
          ) : null}

          <fieldset className="rounded-md border border-border p-3">
            <legend className="px-1 text-sm font-semibold">Contact details from your account</legend>
            <p className="mb-3 text-xs text-muted">Filled in for you. You do not need to retype them.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name" value={form.contactName} onChange={(contactName) => update({ contactName })} />
              {isServiceListing(form.type) ? null : <Field label="Email" value={form.contactEmail} onChange={(contactEmail) => update({ contactEmail })} />}
            </div>
          </fieldset>

          {FEATURED_OFFERS ? (
          <button
            type="button"
            className={form.feature ? "feature-btn is-on glow-hover min-h-11 px-4 text-sm" : "feature-btn glow-hover min-h-11 px-4 text-sm"}
            aria-pressed={form.feature}
            onClick={() => update({ feature: !form.feature })}
          >
            Feature this ad
          </button>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {held ? null : (
              <button type="submit" className="glow-hover min-h-11 rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink">
                {editingId ? (form.feature && !wasFeatured ? "Continue to payment" : "Save changes") : form.feature ? "Continue to payment" : "Publish free ad"}
              </button>
            )}
            <button
              type="button"
              className="min-h-11 rounded-md border border-border px-4 text-sm"
              onClick={() => {
                saveGen.current += 1;
                clearDraft();
                setForm(blankForm(user));
                setErrors([]);
                setStatus("Draft cleared");
              }}
            >
              Clear draft
            </button>
          </div>
        </form>
      </main>
    </Shell>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  inputMode,
  invalid = false,
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  inputMode?: "numeric" | "text";
  invalid?: boolean;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      <input id={id} className={`${fieldClass} ${invalid ? "border-danger ring-2 ring-danger" : ""}`} value={value} inputMode={inputMode} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Select({
  id,
  label,
  value,
  options,
  onChange,
  placeholder = "Select…",
  invalid = false,
}: {
  id: string;
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  placeholder?: string;
  invalid?: boolean;
}) {
  return (
    <label className="block text-sm" htmlFor={id}>
      <span className="mb-1 block font-medium">{label}</span>
      <select
        id={id}
        className={`${fieldClass} ${invalid ? "border-danger ring-2 ring-danger" : ""}`}
        value={value}
        aria-invalid={invalid}
        onChange={(event) => onChange(event.target.value)}
      >
        {placeholder && value !== placeholder ? <option value="">{placeholder}</option> : null}
        {(value && !options.includes(value) ? [value, ...options] : options).map((option) => (
          <option key={option} value={option}>
            {stateName(option)}
          </option>
        ))}
      </select>
    </label>
  );
}
