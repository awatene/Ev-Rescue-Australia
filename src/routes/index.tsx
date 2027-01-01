import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { Battery, BadgeDollarSign, Wrench, Zap } from "lucide-react";
import { TilePhoto } from "@/components/car-art";
import { Shell } from "@/components/shell";
import { Logo } from "@/components/logo";
import { useMarket } from "@/components/market-provider";
import { CarDialog, PartDialog, ServiceDialog } from "@/components/ad-dialog";
import { WriteOffTag } from "@/components/write-off-tag";
import { readState, setIntent } from "@/lib/market/store";
import { FEATURED_OFFERS, SITE_EMAIL, STATES, canViewAd, isEbikeCar, isPublicAd, money, placeLine, serviceHome, servicePlace, vehicleDrive, vehicleName } from "@/lib/market/data";
import { batteryRepairShorts } from "@/lib/market/battery";
import type { HomeSearch } from "@/lib/market/types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [{ title: "EV and Hybrid marketplace | EV Rescue" }],
  }),
  validateSearch: (search: Record<string, unknown>): HomeSearch => {
    const next: HomeSearch = {};
    if (typeof search.open === "string" && search.open) next.open = search.open;
    if (search.panel === "message" || search.panel === "contact" || search.panel === "battery" || search.panel === "report" || search.panel === "flag") next.panel = search.panel;
    if (typeof search.state === "string" && search.state) next.state = search.state;
    if (typeof search.make === "string" && search.make) next.make = search.make;
    if (typeof search.model === "string" && search.model) next.model = search.model;
    if (typeof search.notice === "string" && search.notice) next.notice = search.notice;
    if (search.focus === "cars" || search.focus === "parts" || search.focus === "services") next.focus = search.focus;
    return next;
  },
  component: HomePage,
});

function listedAt(id: string) {
  const stamp = Number(id.slice(id.lastIndexOf("-") + 1));
  return stamp > 1_000_000_000_000 ? stamp : 0;
}

function staffCar(item: { ownerEmail?: string }) {
  const owner = item.ownerEmail?.trim().toLowerCase() ?? "";
  return !owner || owner === SITE_EMAIL;
}

function customerAd(item: { ownerEmail?: string }) {
  return !staffCar(item) && Boolean(item.ownerEmail?.trim());
}

type Active =
  | { kind: "car"; id: string; message: boolean; lookup: boolean; report: boolean; flag?: boolean }
  | { kind: "part"; id: string; message: boolean; lookup: boolean; report: boolean; flag?: boolean }
  | { kind: "service"; id: string; contact: boolean; flag?: boolean }
  | null;

function HomePage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { cars, parts, services, user } = useMarket();
  const [active, setActive] = useState<Active>(null);
  const [notice, setNotice] = useState(search.notice ?? "");
  const [shorts, setShorts] = useState<{ id: string; title: string; wide?: boolean }[]>([]);
  const [playingShort, setPlayingShort] = useState("");
  const [slot, setSlot] = useState(() => Math.floor(Date.now() / 600_000));

  useEffect(() => {
    let cancel = false;
    void batteryRepairShorts()
      .then((rows) => {
        if (!cancel) setShorts(rows);
      })
      .catch(() => {
        if (!cancel) setShorts([]);
      });
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    const tick = () => setSlot(Math.floor(Date.now() / 600_000));
    const timer = window.setInterval(tick, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (search.focus === "parts" || search.open?.startsWith("part:")) {
      void navigate({
        to: "/parts",
        search: {
          ...(search.state ? { state: search.state } : {}),
          ...(search.make ? { make: search.make } : {}),
          ...(search.model ? { model: search.model } : {}),
          ...(search.open ? { open: search.open } : {}),
          ...(search.panel ? { panel: search.panel } : {}),
          ...(search.notice ? { notice: search.notice } : {}),
        },
      });
      return;
    }
    if (search.focus === "services" || search.open?.startsWith("service:")) {
      void navigate({
        to: "/workshops",
        search: {
          ...(search.state ? { state: search.state } : {}),
          ...(search.open ? { open: search.open } : {}),
          ...(search.panel ? { panel: search.panel } : {}),
          ...(search.notice ? { notice: search.notice } : {}),
        },
      });
      return;
    }
    if (search.focus === "cars") {
      void navigate({ to: "/cars", search: search.state ? { state: search.state, notice: search.notice } : {} });
    }
  }, [search.state, search.focus, search.make, search.model, search.notice, navigate]);

  useEffect(() => {
    if (!search.open) return;
    const [kind, id] = search.open.split(":");
    if (!id) return;
    const signedIn = Boolean(readState().user);
    if (kind === "car") {
      const car = cars.find((item) => item.id === id && canViewAd(item, user?.email));
      if (isEbikeCar(car ?? { id })) return;
      setActive({ kind: "car", id, message: search.panel === "message" && signedIn, lookup: search.panel === "battery" && signedIn, report: search.panel === "report" && signedIn, flag: search.panel === "flag" && signedIn });
    }
    if (kind === "service") {
      const service = services.find((item) => item.id === id);
      void navigate({ to: serviceHome(service?.serviceType || ""), search: { open: search.open, ...(search.panel ? { panel: search.panel } : {}) } });
    }
    if (kind === "part") {
      void navigate({ to: "/parts", search: { open: search.open, ...(search.panel ? { panel: search.panel } : {}) } });
    }
  }, [search.open, search.panel, user, cars, services, navigate]);

  useEffect(() => {
    setNotice(search.notice ?? "");
  }, [search.notice]);

  const spotlight = useMemo(() => {
    const stateCars = STATES.flatMap((state, index) => {
      const choices = cars
        .filter((car) => isPublicAd(car) && !isEbikeCar(car) && staffCar(car) && car.state === state)
        .sort((a, b) => a.id.localeCompare(b.id));
      if (!choices.length) return [];
      const car = choices[(slot + index) % choices.length];
      return [{ kind: "car" as const, item: car }];
    });
    const ads = [
      ...cars.filter((car) => isPublicAd(car) && !isEbikeCar(car) && customerAd(car)).map((item) => ({ kind: "car" as const, item })),
      ...parts.filter((part) => isPublicAd(part) && customerAd(part)).map((item) => ({ kind: "part" as const, item })),
      ...services.filter((service) => isPublicAd(service) && customerAd(service)).map((item) => ({ kind: "service" as const, item })),
    ];
    const ranked = ads.sort((a, b) => listedAt(b.item.id) - listedAt(a.item.id) || a.item.id.localeCompare(b.item.id));
    const pool = ranked.filter((ad) => listedAt(ad.item.id) > 0);
    if (!pool.length) return stateCars;
    const size = 8;
    const count = Math.min(size, pool.length);
    const step = pool.length > size ? size : 1;
    const start = (slot * step) % pool.length;
    const rotating = Array.from({ length: count }, (_, index) => pool[(start + index) % pool.length]);
    return [...stateCars, ...rotating];
  }, [cars, parts, services, slot]);

  function allowMessage(target: "car" | "part", id: string) {
    if (readState().user) return true;
    setIntent({ kind: "message", target, id });
    void navigate({ to: "/login" });
    return false;
  }

  function closeDialog() {
    setActive(null);
    if (search.open || search.panel) {
      void navigate({
        to: "/",
        search: {},
        replace: true,
      });
    }
  }

  const openCar = active?.kind === "car" ? cars.find((car) => car.id === active.id && canViewAd(car, user?.email)) : undefined;
  const openPart = active?.kind === "part" ? parts.find((part) => part.id === active.id && canViewAd(part, user?.email)) : undefined;
  const openService = active?.kind === "service" ? services.find((service) => service.id === active.id && canViewAd(service, user?.email)) : undefined;

  return (
    <Shell>
      <section className="relative flex h-[calc(100svh-16.5rem)] overflow-hidden border-b border-border md:h-[calc(100svh-9.5rem)]">
        <img src="/hero-bg.jpg" alt="" className="absolute inset-0 h-full w-full object-cover brightness-[0.3]" />
        <div className="relative mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col items-center justify-center px-4 py-2 text-center">
          <p className="shrink-0 text-xs font-semibold tracking-wide text-accent uppercase [text-shadow:0_0_14px_rgba(34,197,94,0.45)] md:text-xl md:tracking-widest">Australia’s EV second-life marketplace</p>
          <div className="my-1 flex min-h-0 w-full flex-1 items-center justify-center">
            <Logo className="logo-glow h-full max-h-full w-auto object-contain" />
          </div>
          <h1 className="mt-1 shrink-0 text-3xl font-extrabold tracking-tight text-fg sm:text-4xl md:text-5xl">Used EVs, parts and services</h1>
          <p className="mx-auto mt-1 line-clamp-2 max-w-xl shrink-0 text-xs text-fg md:text-sm">
            Buy and sell used electric vehicles, parts and find local EV mechanics.
          </p>
          <div className="mt-2 flex shrink-0 flex-wrap justify-center gap-3">
            <Link to="/cars" className="glow-hover inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink">
              Browse EVs
            </Link>
          </div>
          {notice ? (
            <p className="mt-4 max-w-xl rounded-md border border-accent bg-black/70 px-4 py-3 text-sm text-fg" role="status">
              Your ad is live.
              {notice === "featured"
                ? " It is in the featured strip. Card numbers were not stored. A real charge starts when PayPal is connected."
                : ""}
              <button type="button" className="feature-btn glow-hover ml-3 min-h-11 px-3 text-sm" onClick={() => setNotice("")}>
                Dismiss
              </button>
            </p>
          ) : null}
        </div>
      </section>

      <section id="why" className="border-y border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <h2 className="text-2xl font-bold">Why list on EV Rescue</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                { Icon: Zap, title: "EV buyers only", text: "No petrol or diesel traffic. People here are looking for second-hand EVs, including repaired write-offs." },
                { Icon: BadgeDollarSign, title: "Free ads", text: FEATURED_OFFERS ? "Place an ad at no cost. A featured spot on the home page and at the top of the ad pages is a paid option." : "Place an ad at no cost. Paid featuring is not on yet." },
                { Icon: Battery, title: "Battery & write-off focus", text: "Buyers can check battery longevity and a PPSR accident report. Built for repaired write-off EVs." },
                { Icon: Wrench, title: "Parts and workshops together", text: "List parts or advertise your EV workshop alongside the cars." },
              ] as const
            ).map((item) => (
              <article key={item.title} className="rounded-md border border-border bg-bg p-4">
                <item.Icon className="h-5 w-5 text-accent" aria-hidden="true" />
                <h3 className="mt-3 font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm text-muted">{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-border" aria-label="Ads">
        <div className="mx-auto max-w-6xl px-4 py-8">
          <h2 className="text-lg font-bold">Latest ads</h2>
          <p className="mt-1 text-sm text-muted">Newest customer ads, plus one directory car from each state. Changes every 10 minutes.</p>
          {spotlight.length === 0 ? (
            <p className="text-sm text-muted">No ads yet.</p>
          ) : (
            <div className="mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {spotlight.map((entry) => {
                const title =
                  entry.kind === "car"
                    ? vehicleName(entry.item)
                    : entry.kind === "part"
                      ? entry.item.title
                      : entry.item.name;
                const price = entry.kind === "car" || entry.kind === "part" ? money(entry.item.price) : "";
                const place = entry.kind === "service" ? servicePlace(entry.item) : placeLine(entry.item.city, entry.item.state);
                const category =
                  entry.kind === "car"
                    ? vehicleDrive(entry.item) === "hybrid"
                      ? "Hybrid"
                      : "Electric"
                    : entry.kind === "part"
                      ? "Parts"
                      : entry.item.serviceType === "Charger"
                        ? "Charging"
                        : entry.item.serviceType === "Battery"
                          ? "Pre-purchase & battery"
                          : "Repair & Service";
                const summary = entry.kind === "part" ? entry.item.description : entry.item.note;
                const photo = entry.item.photos.find((item) => item.trim());
                return (
                  <button
                    key={`${entry.kind}-${entry.item.id}`}
                    type="button"
                    className="w-[78%] max-w-sm shrink-0 snap-center overflow-hidden rounded-md border border-border bg-bg text-left sm:w-72"
                    onClick={() => {
                      if (entry.kind === "car") setActive({ kind: "car", id: entry.item.id, message: false, lookup: false, report: false });
                      if (entry.kind === "part") setActive({ kind: "part", id: entry.item.id, message: false, lookup: false, report: false });
                      if (entry.kind === "service") setActive({ kind: "service", id: entry.item.id, contact: false });
                    }}
                  >
                    <div className="relative">
                      <TilePhoto src={photo} make={entry.kind === "service" ? "Other" : entry.item.make} fit={entry.kind === "service" ? "contain" : "cover"} />
                      {entry.kind === "car" && entry.item.writeoff ? <WriteOffTag className="absolute top-2 left-2" /> : null}
                    </div>
                    <div className="px-3 py-2">
                      <p className="text-xs font-bold tracking-wide text-accent uppercase">{category}</p>
                      <h3 className="line-clamp-1 text-sm font-semibold">{title}</h3>
                      {price ? <p className="mt-1 text-sm font-semibold text-accent">{price}</p> : null}
                      {summary ? <p className="mt-1 line-clamp-1 text-xs text-muted">{summary}</p> : null}
                      <p className="mt-1 text-xs">{place}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {shorts.length ? (
        <section className="border-t border-border" aria-label="Battery videos">
          <div className="mx-auto max-w-6xl px-4 py-6">
            <h2 className="text-lg font-bold">Battery videos</h2>
            <div className="mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {shorts.map((short) => (
                <div key={short.id} className={`${short.wide ? "w-72 sm:w-80" : "w-44 sm:w-52"} shrink-0 snap-start overflow-hidden rounded-md border border-border bg-bg`}>
                  {playingShort === short.id ? (
                    <iframe
                      className={`${short.wide ? "aspect-video" : "aspect-[9/16]"} w-full`}
                      src={`https://www.youtube-nocookie.com/embed/${short.id}?autoplay=1&playsinline=1`}
                      title={short.title}
                      allow="autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  ) : (
                    <button
                      type="button"
                      className="block w-full text-left"
                      onClick={() => {
                        flushSync(() => setPlayingShort(short.id));
                      }}
                    >
                      <img src={`https://i.ytimg.com/vi/${short.id}/hqdefault.jpg`} alt="" className={`${short.wide ? "aspect-video" : "aspect-[9/16]"} w-full object-cover`} />
                    </button>
                  )}
                  <p className="line-clamp-2 px-2 py-2 text-sm font-semibold">{short.title}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section id="longevity" className="border-t border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <h2 className="text-2xl font-bold">Longevity after warranty</h2>
          <p className="mt-1 text-muted">Modern EV batteries are built to last well beyond the warranty.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["15–20 years", "Typical lifespan under normal use"],
              ["1–2% per year", "Usual battery wear"],
              ["Over 80%", "Capacity after 200,000 km"],
              ["Up to 804,000 km", "What Tesla modules are designed for"],
            ].map(([title, text]) => (
              <div key={title} className="rounded-md border border-border bg-bg p-4">
                <p className="text-lg font-bold">{title}</p>
                <p className="text-sm text-muted">{text}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <article className="rounded-md border border-border p-4">
              <h3 className="font-semibold">What helps batteries last</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
                <li>Use slower home charging more than fast charging</li>
                <li>Keep the battery between 20–80% most of the time</li>
                <li>Avoid extreme heat or cold when you can</li>
              </ul>
            </article>
            <article className="rounded-md border border-border p-4">
              <h3 className="font-semibold">Battery replacement is rare</h3>
              <p className="mt-2 text-sm text-muted">
                Full battery replacement is rare — about 0.3% of cars from 2022 onward. A used pack often costs less
                than a second-hand petrol engine, and an EV mechanic can fit it. That is how an EV becomes a forever
                car.
              </p>
            </article>
            <article className="rounded-md border border-border p-4">
              <h3 className="font-semibold">Comfort, safety, technology</h3>
              <p className="mt-2 text-sm text-muted">
                These cars already have strong comfort, safety and technology. Monthly software updates keep improving
                the car you bought, so many owners see no need to change models every few years.
              </p>
            </article>
          </div>
        </div>
      </section>

      {openCar && active?.kind === "car" ? (
        <CarDialog
          car={openCar}
          startMessage={active.message}
          startLookup={active.lookup}
          startReport={active.report}
          startFlag={Boolean(active.flag)}
          onClose={closeDialog}
          onLookupStarted={() => {
            if (search.panel !== "battery") return;
            void navigate({
              to: "/",
              search: { open: `car:${openCar.id}` },
              replace: true,
            });
          }}
          onReportStarted={() => {
            if (search.panel !== "report") return;
            void navigate({
              to: "/",
              search: { open: `car:${openCar.id}` },
              replace: true,
            });
          }}
          onMessage={() => allowMessage("car", openCar.id)}
          onOpenPart={(id) => setActive({ kind: "part", id, message: false, lookup: false, report: false })}
          onOpenCar={(id) => setActive({ kind: "car", id, message: false, lookup: false, report: false })}
        />
      ) : null}
      {openPart && active?.kind === "part" ? (
        <PartDialog
          part={openPart}
          startMessage={active.message}
          startLookup={active.lookup}
          startFlag={Boolean(active.flag)}
          onClose={closeDialog}
          onMessage={() => allowMessage("part", openPart.id)}
          onOpenPart={(id) => setActive({ kind: "part", id, message: false, lookup: false, report: false })}
        />
      ) : null}
      {openService && active?.kind === "service" ? (
        <ServiceDialog service={openService} showContact={active.contact} startFlag={Boolean(active.flag)} onClose={closeDialog} onContact={() => true} onOpenService={(id) => setActive({ kind: "service", id, contact: false })} />
      ) : null}
    </Shell>
  );
}
