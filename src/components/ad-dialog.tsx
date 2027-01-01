import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useNavigate } from "@tanstack/react-router";
import { X } from "lucide-react";
import { EXPLOREN_SITES } from "@/lib/market/exploren-sites";
import { money, kmLabel, DEMO_PHONE, DEMO_EMAIL, ALL_STATES, AUSTRALIA_WIDE, canViewAd, isEbikeCar, isNationwide, placeLine, plateClass, plateFont, plateName, servicePlace, serviceWebsite, vehicleName } from "@/lib/market/data";
import { lookupBatteryType, type BatteryLookup } from "@/lib/market/battery";
import { loadProfile } from "@/lib/market/profiles";
import { isSaved, toggleSaved } from "@/lib/market/saved";
import { useMarket } from "@/components/market-provider";
import type { Car, Part, Service } from "@/lib/market/types";
import { Charging } from "@/components/charging";
import { TilePhoto } from "@/components/car-art";
import { WriteOffTag } from "@/components/write-off-tag";
import { RegionPreview } from "@/components/region-map";
import { carFeatureLabels } from "@/lib/market/car-features";
import { SITE_ORIGIN } from "@/lib/market/schema";

function SpecList({ ids }: { ids?: string[] }) {
  const [open, setOpen] = useState(false);
  const labels = carFeatureLabels(ids ?? []);
  if (!labels.length) return null;
  const limit = 6;
  const shown = open || labels.length <= limit ? labels : labels.slice(0, limit);
  return (
    <section className="mt-4">
      <h3 className="text-sm font-semibold">Specifications</h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {shown.map((label) => (
          <li key={label} className="rounded-md border border-border px-2 py-1 text-xs">
            {label}
          </li>
        ))}
      </ul>
      {labels.length > limit ? (
        <button type="button" className="mt-2 min-h-11 text-sm font-semibold text-accent" onClick={() => setOpen((value) => !value)}>
          {open ? "Show less" : "Show more"}
        </button>
      ) : null}
    </section>
  );
}

export function OpeningAd({ status, onClose }: { status: "loading" | "missing"; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[1300] flex flex-col bg-surface">
      <button type="button" className="min-h-11 self-start px-4 text-sm font-semibold" onClick={onClose}>
        Back
      </button>
      <p className="px-4 py-6 text-sm">{status === "missing" ? "This ad is no longer listed." : "Opening this ad…"}</p>
    </div>
  );
}

export function DialogFrame({
  title,
  onClose,
  media,
  children,
  rail,
}: {
  title: string;
  onClose: () => void;
  media: ReactNode;
  children: ReactNode;
  rail?: ReactNode;
}) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[1300] flex flex-col bg-surface" role="presentation">
      <div className="sticky top-0 z-20 flex items-center justify-between bg-black px-2 py-2">
        <button type="button" className="min-h-11 rounded-md px-4 text-sm font-semibold text-white" onClick={onClose}>
          Back
        </button>
        <button
          type="button"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-white"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>
      </div>
      <div role="dialog" aria-modal="true" aria-label={title} className="flex min-h-0 flex-1 flex-col overflow-y-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex-row md:overflow-hidden">
        <div className={`relative bg-black ${rail ? "h-[46vh] shrink-0 md:h-auto md:min-h-0 md:flex-1" : "w-full"}`}>
          {rail ? media : (
            <>
              {media}
              <div className="mx-auto w-full max-w-3xl px-4 py-4">{children}</div>
            </>
          )}
        </div>
        {rail ? (
          <aside className="w-full shrink-0 border-t border-border bg-surface md:flex md:min-h-0 md:w-[40%] md:flex-col md:overflow-y-auto md:border-t-0 md:border-l md:[-ms-overflow-style:none] md:[scrollbar-width:none] md:[&::-webkit-scrollbar]:hidden">
            <div className="px-4 py-4">{children}</div>
            <div className="border-t border-border px-3 py-3">{rail}</div>
          </aside>
        ) : null}
      </div>
    </div>
  );
}

function useSaved(key: string) {
  const { user, setIntent } = useMarket();
  const navigate = useNavigate();
  const email = user?.email ?? "";
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    setSaved(email ? isSaved(email, key) : false);
  }, [email, key]);
  function toggle() {
    if (!email) {
      const [target, id] = key.split(":");
      if ((target === "car" || target === "part" || target === "service") && id) {
        setIntent({ kind: "save", target, id });
      }
      void navigate({ to: "/login" });
      return;
    }
    setSaved(toggleSaved(email, key));
  }
  return [saved, toggle] as const;
}

function fileFromPhoto(image?: string) {
  const match = image?.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) return null;
  const bytes = Uint8Array.from(atob(match[2].replace(/\s/g, "")), (char) => char.charCodeAt(0));
  return new File([bytes], "ad.jpg", { type: match[1] });
}

async function shareAd(kind: string, id: string, title: string, image?: string) {
  const link = `${SITE_ORIGIN}/ad/${kind}/${encodeURIComponent(id)}`;
  const file = fileFromPhoto(image);
  try {
    if (navigator.share) {
      if (file) {
        const withPicture = { title, url: link, files: [file] };
        if (!navigator.canShare || navigator.canShare(withPicture)) {
          await navigator.share(withPicture);
          return "";
        }
      }
      await navigator.share({ title, url: link });
      return "";
    }
    await navigator.clipboard.writeText(`${title}\n${link}`);
    return "Link copied.";
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return "";
    try {
      await navigator.clipboard.writeText(`${title}\n${link}`);
      return "Link copied.";
    } catch {
      return link;
    }
  }
}

function SellerCard({ name, detail, email }: { name: string; detail: string; email?: string }) {
  const { accounts, user } = useMarket();
  const [photo, setPhoto] = useState("");
  const key = email?.trim().toLowerCase() || "";
  const letters = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  useEffect(() => {
    if (!key) {
      setPhoto("");
      return;
    }
    const local = accounts.find((account) => account.email.toLowerCase() === key);
    const mine = user?.email.toLowerCase() === key ? user.photo : "";
    const known = local?.photo || mine || "";
    if (known) {
      setPhoto(known);
      return;
    }
    let cancel = false;
    void loadProfile({ data: { email: key } })
      .then((profile) => {
        if (!cancel) setPhoto(profile?.photo || "");
      })
      .catch(() => {
        if (!cancel) setPhoto("");
      });
    return () => {
      cancel = true;
    };
  }, [accounts, key, user]);

  return (
    <section className="mt-5 border-t border-border pt-4">
      <h3 className="text-sm font-semibold">Seller</h3>
      <div className="mt-3 flex items-center gap-3">
        {photo ? (
          <img src={photo} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
        ) : (
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#bfdbfe] text-sm font-bold text-[#1e3a8a]">{letters || "S"}</span>
        )}
        <div>
          <p className="font-semibold">{name}</p>
          <p className="text-sm text-muted">{detail}</p>
        </div>
      </div>
    </section>
  );
}

function youtubeId(value: string) {
  const match = value.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{11})/);
  return match?.[1] ?? "";
}

function BatteryResult({ found, make, model, year }: { found: BatteryLookup; make: string; model: string; year: string }) {
  const [playing, setPlaying] = useState("");
  const search = `https://www.youtube.com/results?search_query=${encodeURIComponent(`"${year} ${make} ${model}" battery`)}`;
  const tiles = (found.videos?.length ? found.videos : found.videoUrl ? [{ url: found.videoUrl, title: found.videoTitle }] : [])
    .map((video) => ({ ...video, id: youtubeId(video.url) }))
    .filter((video) => video.id)
    .slice(0, 6);
  return (
    <div className="mt-2 rounded-md bg-bg p-3 text-sm">
      <p>
        <span className="font-semibold">Chemical makeup: </span>
        {found.makeup || found.chemistry}
      </p>
      <p className="mt-2">
        <span className="font-semibold">Range: </span>
        {found.range}
      </p>
      <p className="mt-2">
        Typical pack: {found.capacity}. {found.note}
      </p>
      <p className="mt-2">{found.longevity}</p>
      <p className="mt-2 text-muted">Not a reading of this exact car.</p>
      {tiles.length ? (
        <div className="mt-3 flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain touch-pan-x [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tiles.map((video) => (
            <div key={video.id} className="w-[46%] shrink-0 snap-start overflow-hidden rounded-md border border-border bg-surface">
              {playing === video.id ? (
                <iframe
                  className="aspect-video w-full"
                  src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&playsinline=1`}
                  title={video.title || "Real-world battery test"}
                  allow="autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : (
                <button
                  type="button"
                  className="block w-full text-left"
                  onClick={() => {
                    flushSync(() => setPlaying(video.id));
                  }}
                >
                  <img src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} alt="" className="aspect-video w-full object-cover" />
                </button>
              )}
              <p className="line-clamp-2 px-2 py-1 text-xs font-semibold">{video.title || "Real-world battery test"}</p>
            </div>
          ))}
        </div>
      ) : (
        <a className="mt-3 inline-flex min-h-11 items-center text-accent underline" href={search} target="_blank" rel="noreferrer">
          Real-world battery tests on YouTube
        </a>
      )}
    </div>
  );
}

function ZoomPhoto({ src, onSwipe }: { src: string; onSwipe: (step: number) => void }) {
  const [scale, setScale] = useState(1);
  const [shift, setShift] = useState({ x: 0, y: 0 });
  const zoom = useRef(1);
  const points = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ gap: number; scale: number } | null>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  function gap() {
    const [a, b] = [...points.current.values()];
    if (!a || !b) return 0;
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  return (
    <div
      className="flex h-[100dvh] w-full items-center justify-center overflow-hidden touch-none"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        points.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (points.current.size >= 2) {
          pinch.current = { gap: gap(), scale };
          drag.current = null;
        } else if (scale > 1) {
          drag.current = { x: event.clientX, y: event.clientY, ox: shift.x, oy: shift.y };
        }
      }}
      onPointerMove={(event) => {
        if (!points.current.has(event.pointerId)) return;
        points.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (points.current.size >= 2 && pinch.current?.gap) {
          const next = (gap() / pinch.current.gap) * pinch.current.scale;
          const clamped = Math.min(4, Math.max(1, next));
          zoom.current = clamped;
          setScale(clamped);
          return;
        }
        if (drag.current && scale > 1) {
          setShift({ x: drag.current.ox + event.clientX - drag.current.x, y: drag.current.oy + event.clientY - drag.current.y });
        }
      }}
      onPointerUp={(event) => {
        const began = points.current.get(event.pointerId);
        points.current.delete(event.pointerId);
        pinch.current = null;
        drag.current = null;
        if (zoom.current <= 1.02 && began && points.current.size === 0) {
          const dx = event.clientX - began.x;
          const dy = event.clientY - began.y;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) onSwipe(dx < 0 ? 1 : -1);
          zoom.current = 1;
          setScale(1);
          setShift({ x: 0, y: 0 });
        }
      }}
      onPointerCancel={() => {
        points.current.clear();
        pinch.current = null;
        drag.current = null;
      }}
    >
      <img src={src} alt="" draggable={false} style={{ transform: `translate(${shift.x}px, ${shift.y}px) scale(${scale})` }} className="max-h-[100dvh] w-full object-contain select-none" />
    </div>
  );
}

function AdPhotos({ photos, make, stage = false, fill = false }: { photos: string[]; make: string; stage?: boolean; fill?: boolean }) {
  const [index, setIndex] = useState(0);
  const [large, setLarge] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const total = photos.length;

  function show(next: number) {
    if (!total) return;
    setIndex((next + total) % total);
  }

  function gesture(onTap: () => void) {
    return {
      onPointerDown: (event: { clientX: number; clientY: number }) => {
        start.current = { x: event.clientX, y: event.clientY };
      },
      onPointerUp: (event: { clientX: number; clientY: number }) => {
        if (!start.current) return;
        const dx = event.clientX - start.current.x;
        const dy = event.clientY - start.current.y;
        start.current = null;
        if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
        swiped.current = true;
        show(index + (dx < 0 ? 1 : -1));
      },
      onClick: () => {
        if (swiped.current) {
          swiped.current = false;
          return;
        }
        onTap();
      },
    };
  }

  const photo = photos[index];
  const counter =
    total > 1 ? (
      <span className="pointer-events-none absolute right-3 bottom-3 rounded bg-black/70 px-2 py-1 text-xs text-white">
        {index + 1} / {total}
      </span>
    ) : null;

  if (!total) {
    return (
      <div className="flex min-h-40 items-center justify-center bg-black px-6 py-10 text-center text-sm text-muted">
        No photo
      </div>
    );
  }

  return (
    <>
      <div className={fill ? "absolute inset-0 flex flex-col bg-black" : "relative flex w-full items-center justify-center bg-black"}>
        <div className={fill ? "relative min-h-0 flex-1" : "relative w-full"} {...gesture(() => setLarge(true))}>
          <img src={photo} alt="" className={fill ? "absolute inset-0 h-full w-full object-contain" : "max-h-[46vh] w-full object-contain"} />
          {fill ? null : counter}
        </div>
        {fill && total > 1 ? (
          <div className="flex gap-1 overflow-x-auto bg-black px-2 py-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {photos.map((src, item) => (
              <button
                key={`${src}-${item}`}
                type="button"
                className={`h-14 w-20 shrink-0 overflow-hidden rounded border ${item === index ? "border-white" : "border-transparent"}`}
                onClick={() => setIndex(item)}
                aria-label={`Photo ${item + 1}`}
              >
                <img src={src} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {large && stage ? (
        <div className="fixed inset-0 z-[60] bg-black">
          <button type="button" className="absolute top-4 right-4 z-10 min-h-11 min-w-11 rounded-md bg-surface text-fg" onClick={() => setLarge(false)} aria-label="Close enlarged photo">
            <X className="mx-auto h-5 w-5" />
          </button>
          <div className="relative h-[100dvh] w-full">
            <ZoomPhoto key={photo} src={photo} onSwipe={(step) => show(index + step)} />
            {counter}
          </div>
        </div>
      ) : null}
    </>
  );
}

function BuyerPanel({
  kind,
  id,
  title,
  price,
  meta,
  description,
  extras,
  sellerName,
  sellerDetail,
  sellerEmail,
  image,
  messageId,
  text,
  onText,
  sent,
  sentNote,
  onSend,
  onSeeReply,
  children,
  allowMessage = true,
  hideDescription = false,
}: {
  kind: string;
  id: string;
  title: string;
  price: string;
  meta: string;
  description: string;
  extras?: ReactNode;
  sellerName: string;
  sellerDetail: string;
  sellerEmail?: string;
  image?: string;
  messageId: string;
  text: string;
  onText: (value: string) => void;
  sent: boolean;
  sentNote: string;
  onSend: (body: string) => void;
  onSeeReply: () => void;
  children?: ReactNode;
  allowMessage?: boolean;
  hideDescription?: boolean;
}) {
  const [saved, toggleSaved] = useSaved(`${kind}:${id}`);
  const [shareNote, setShareNote] = useState("");

  async function share() {
    const note = await shareAd(kind, id, title, image);
    if (note) setShareNote(note);
  }

  return (
    <>
      <p className="text-3xl font-bold">{price}</p>
      <h2 className="mt-1 text-xl font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-muted">{meta}</p>
      <div className="mt-3 flex gap-2">
        <button type="button" className="glow-hover min-h-11 rounded-md border border-border px-4 text-sm font-semibold" onClick={toggleSaved}>
          {saved ? "Saved" : "Save"}
        </button>
        <button type="button" className="glow-hover min-h-11 rounded-md border border-border px-4 text-sm font-semibold" onClick={() => void share()}>
          Share
        </button>
      </div>
      {shareNote ? <p className="mt-2 text-sm text-muted">{shareNote}</p> : null}
      {extras}
      {allowMessage ? (
      <form
        className="mt-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (sent) {
            onSeeReply();
            return;
          }
          onSend(text);
        }}
      >
        <label className="mb-1 block text-sm font-medium" htmlFor={messageId}>
          Your message
        </label>
        <MessageLine id={messageId} value={text} onChange={onText} />
        <button type="submit" className="glow-hover mt-2 min-h-11 w-full rounded-md bg-accent text-sm font-semibold text-accent-ink">
          {sent ? "See reply" : "Send message"}
        </button>
        {sent ? (
          <p className="mt-3 rounded-md border border-accent bg-bg p-3 text-sm" role="status">
            {sentNote}
          </p>
        ) : null}
      </form>
      ) : null}
      {hideDescription ? null : (
      <section className="mt-5 border-t border-border pt-4">
        <h3 className="text-sm font-semibold">Description</h3>
        <p className="mt-2 text-sm">{description || "No description added."}</p>
      </section>
      )}
      <SellerCard name={sellerName} detail={sellerDetail} email={sellerEmail} />
      {children}
    </>
  );
}

function OtherParts({ currentId, onOpen }: { currentId: string; onOpen: (id: string) => void }) {
  const { parts, user } = useMarket();
  const others = parts.filter((item) => item.id !== currentId && canViewAd(item, user?.email));
  if (!others.length) return null;
  return (
    <div>
      <h3 className="text-sm font-semibold">Other parts</h3>
      <div className="mt-2 flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain touch-pan-x [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {others.map((item) => (
        <button key={item.id} type="button" className="w-[calc(50%-0.25rem)] shrink-0 snap-start overflow-hidden rounded-md border border-border bg-surface text-left" onClick={() => onOpen(item.id)}>
          <TilePhoto src={item.photos.find((photo) => photo.trim())} make={item.make} />
          <div className="px-2 py-2">
            <p className="line-clamp-1 text-sm font-semibold">{item.title}</p>
            <p className="mt-1 text-xs font-semibold text-accent">{money(item.price)}</p>
            <p className="mt-1 text-xs">{isNationwide(item.state) ? (item.state === AUSTRALIA_WIDE ? AUSTRALIA_WIDE : ALL_STATES) : item.city}</p>
          </div>
        </button>
      ))}
      </div>
    </div>
  );
}

function OtherServices({ currentId, onOpen }: { currentId: string; onOpen: (id: string) => void }) {
  const { services, user } = useMarket();
  const others = services.filter((item) => item.id !== currentId && canViewAd(item, user?.email));
  if (!others.length) return null;
  return (
    <div>
      <h3 className="text-sm font-semibold">Other services</h3>
      <div className="mt-2 flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain touch-pan-x [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {others.map((item) => (
        <button key={item.id} type="button" className="w-[calc(50%-0.25rem)] shrink-0 snap-start overflow-hidden rounded-md border border-border bg-surface text-left" onClick={() => onOpen(item.id)}>
          <TilePhoto src={item.photos.find((photo) => photo.trim())} make="Other" />
          <div className="px-2 py-2">
            <p className="line-clamp-1 text-sm font-semibold">{item.name}</p>
            <p className="mt-1 text-xs">{servicePlace(item)}</p>
          </div>
        </button>
      ))}
      </div>
    </div>
  );
}

function OtherCars({ currentId, onOpen }: { currentId: string; onOpen: (id: string) => void }) {
  const { cars, user } = useMarket();
  const others = cars.filter((item) => item.id !== currentId && canViewAd(item, user?.email) && !isEbikeCar(item));
  if (!others.length) return <p className="text-sm text-muted">No other cars listed.</p>;
  return (
    <div>
      <h3 className="text-sm font-semibold">Other cars</h3>
      <div className="mt-2 flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain touch-pan-x [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {others.map((item) => (
        <button key={item.id} type="button" className="w-[calc(50%-0.25rem)] shrink-0 snap-start overflow-hidden rounded-md border border-border bg-surface text-left" onClick={() => onOpen(item.id)}>
          <TilePhoto src={item.photos.find((photo) => photo.trim())} make={item.make} />
          <div className="px-2 py-2">
            <p className="line-clamp-1 text-sm font-semibold">{vehicleName(item)}</p>
            <p className="mt-1 text-xs font-semibold text-accent">{money(item.price)}</p>
            <p className="mt-1 text-xs">{isNationwide(item.state) ? (item.state === AUSTRALIA_WIDE ? AUSTRALIA_WIDE : ALL_STATES) : item.city}</p>
          </div>
        </button>
      ))}
      </div>
    </div>
  );
}

export function CarDialog({
  car,
  startMessage,
  startLookup = false,
  startReport = false,
  startFlag = false,
  onClose,
  onMessage,
  onLookupStarted,
  onReportStarted,
  onOpenCar,
  reviewActions,
}: {
  car: Car;
  startMessage: boolean;
  startLookup?: boolean;
  startReport?: boolean;
  startFlag?: boolean;
  onClose: () => void;
  onMessage: () => boolean;
  onLookupStarted?: () => void;
  onReportStarted?: () => void;
  onOpenPart: (id: string) => void;
  onOpenCar?: (id: string) => void;
  reviewActions?: ReactNode;
}) {
  const { user, messages, addMessage, setIntent } = useMarket();
  const navigate = useNavigate();
  const [text, setText] = useState("Hi, is this still available?");
  const [sent, setSent] = useState(false);
  const [batteryBusy, setBatteryBusy] = useState(false);
  const [batteryError, setBatteryError] = useState("");
  const [batteryResult, setBatteryResult] = useState<BatteryLookup | null>(null);
  const [reportNote, setReportNote] = useState("");
  const specs = car.specs;
  const sellerDetails = [specs?.extra ? specs.extra : ""].filter(Boolean);
  const thread = [...messages]
    .filter(
      (message) =>
        message.kind === "car" &&
        message.adId === car.id &&
        !!user &&
        message.buyerEmail.toLowerCase() === user.email.toLowerCase(),
    )
    .sort((a, b) => b.createdAt - a.createdAt)[0];
  const sentMessage = sent;

  useEffect(() => {
    setSent(false);
    setBatteryResult(null);
    setBatteryError("");
  }, [car.id, startMessage]);

  const startedLookup = useRef(false);
  const startedReport = useRef(false);

  function openReport() {
    if (!user) {
      setIntent({ kind: "report", target: "car", id: car.id });
      void navigate({ to: "/login" });
      return;
    }
    const opened = window.open("https://www.ppsr.gov.au/", "_blank", "noopener,noreferrer");
    if (!opened) setReportNote("Press the button again to open the government PPSR page.");
  }

  useEffect(() => {
    if (!startReport || startedReport.current) return;
    startedReport.current = true;
    onReportStarted?.();
    openReport();
  }, [startReport]);

  async function lookupBattery() {
    if (!user) {
      setIntent({ kind: "battery", target: "car", id: car.id });
      void navigate({ to: "/login" });
      return;
    }
    if (batteryBusy) return;
    setBatteryError("");
    setBatteryBusy(true);
    try {
      const found = await lookupBatteryType({
        data: { make: car.make, model: car.model, year: String(car.year), vin: car.vin || specs?.vin },
      });
      setBatteryResult(found);
    } catch (error) {
      setBatteryError(error instanceof Error ? error.message : "Battery lookup is unavailable. Try again.");
    } finally {
      setBatteryBusy(false);
    }
  }

  useEffect(() => {
    if (!startLookup || startedLookup.current) return;
    startedLookup.current = true;
    onLookupStarted?.();
    void lookupBattery();
  }, [startLookup]);

  return (
    <DialogFrame
      title={vehicleName(car)}
      onClose={onClose}
      media={<AdPhotos key={car.id} photos={car.photos} make={car.make} stage fill />}
      rail={<OtherCars currentId={car.id} onOpen={(id) => onOpenCar?.(id)} />}
    >
      {reviewActions}
      <BuyerPanel
        kind="car"
        id={car.id}
        title={vehicleName(car)}
        price={money(car.price)}
        meta={`${
          car.ebike || car.id.startsWith("ebike-") ? `${new Intl.NumberFormat("en-AU").format(car.km)} hours` : kmLabel(car.km)
        } · ${placeLine(car.city, car.state)}`}
        description={car.note}
        image={car.photos.find((photo) => photo.trim())}
        extras={
          <>
            {car.writeoff ? <WriteOffTag pinned className="mt-3" /> : null}
            {car.contactPhone || car.website ? (
              <div className="mt-3 rounded-md bg-bg p-3 text-sm">
                {car.contactPhone ? (
                  <p>
                    Phone{" "}
                    <a className="font-semibold text-accent underline" href={`tel:${car.contactPhone.replace(/[^\d+]/g, "")}`}>
                      {car.contactPhone}
                    </a>
                  </p>
                ) : null}
                {car.website ? (
                  <p className={car.contactPhone ? "mt-2" : ""}>
                    Website{" "}
                    <a className="break-all font-semibold text-accent underline" href={car.website} target="_blank" rel="noreferrer">
                      {car.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                    </a>
                  </p>
                ) : null}
              </div>
            ) : null}
            {car.registration ? (
              <p className={`rego-plate rego-ad mt-3 ${plateClass(car.state)}`}>
                <span style={{ fontSize: plateFont(car.registration) }}>{car.registration}</span>
                {plateName(car.state) ? <span className="rego-legend">{plateName(car.state)}</span> : null}
              </p>
            ) : null}
            <section className="mt-4">
              <h3 className="text-sm font-semibold">Description</h3>
              <p className="mt-1 text-sm">{car.note || "No description added."}</p>
              {car.vin || specs?.vin ? <p className="mt-2 text-sm">VIN: {car.vin || specs?.vin}</p> : null}
            </section>
            <SpecList ids={specs?.features} />
            {batteryBusy ? (
              <Charging className="mt-3" label="Looking up battery…" />
            ) : (
              <button type="button" className="lookup-plate glow-hover mt-3 min-h-11 px-3 text-sm" onClick={() => void lookupBattery()}>
                Look up battery type
              </button>
            )}
            {batteryError ? <p className="mt-2 text-sm text-danger">{batteryError}</p> : null}
            {batteryResult ? <BatteryResult found={batteryResult} make={car.make} model={car.model} year={String(car.year)} /> : null}
            {car.writeoff ? (
              <>
                <button type="button" className="lookup-plate glow-hover mt-4 min-h-11 px-4 text-sm" onClick={openReport}>
                  Look up accident report
                </button>
                {reportNote ? <p className="mt-2 text-sm text-muted">{reportNote}</p> : null}
              </>
            ) : null}
            <RegionPreview state={car.state} city={car.city} pin large short />
          </>
        }
        sellerName={car.contactName || (car.seller === "Dealer" ? "Dealer" : "Private seller")}
        sellerDetail={`${car.seller} · ${placeLine(car.city, car.state)}`}
        sellerEmail={car.ownerEmail || car.contactEmail}
        messageId="seller-message"
        text={text}
        onText={setText}
        sent={sentMessage}
        sentNote={
          car.ownerEmail || car.contactEmail
            ? "Sent. The seller will see it in Inbox when they sign in with the email on this ad. Nothing was emailed."
            : "This demo ad has no seller account, so it was not added to an inbox."
        }
        onSend={(body) => {
          if (!user) {
            onMessage();
            return;
          }
          if (!body.trim()) return;
          const sellerEmail = car.ownerEmail || car.contactEmail || "";
          if (sellerEmail) {
            addMessage({
              id: `m-${Date.now()}`,
              kind: "car",
              adId: car.id,
              adTitle: vehicleName(car),
              sellerEmail,
              buyerEmail: user.email,
              buyerName: user.name,
              text: body.trim(),
              createdAt: Date.now(),
              read: false,
            });
          }
          setText(body);
          setSent(true);
        }}
        onSeeReply={() => {
          void navigate({ to: "/inbox", search: thread ? { open: thread.id } : {} });
        }}
        allowMessage={!car.id.startsWith("listed-")}
        hideDescription
      >
        {sellerDetails.length ? (
          <div className="mt-4 rounded-md bg-bg p-3 text-sm">
            {sellerDetails.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        ) : null}
        <ReportAd kind="car" id={car.id} title={vehicleName(car)} startOpen={startFlag} />
      </BuyerPanel>
    </DialogFrame>
  );
}

export function PartDialog({
  part,
  startMessage,
  startLookup = false,
  startFlag = false,
  onClose,
  onMessage,
  onLookupStarted,
  onOpenPart,
  reviewActions,
}: {
  part: Part;
  startMessage: boolean;
  startLookup?: boolean;
  startFlag?: boolean;
  onClose: () => void;
  onMessage: () => boolean;
  onLookupStarted?: () => void;
  onOpenPart?: (id: string) => void;
  reviewActions?: ReactNode;
}) {
  const { user, messages, addMessage, setIntent } = useMarket();
  const navigate = useNavigate();
  const [text, setText] = useState("Hi, is this still available?");
  const [sent, setSent] = useState(false);
  const [batteryBusy, setBatteryBusy] = useState(false);
  const [batteryError, setBatteryError] = useState("");
  const [batteryResult, setBatteryResult] = useState<BatteryLookup | null>(null);
  const startedLookup = useRef(false);
  const thread = [...messages]
    .filter(
      (message) =>
        message.kind === "part" &&
        message.adId === part.id &&
        !!user &&
        message.buyerEmail.toLowerCase() === user.email.toLowerCase(),
    )
    .sort((a, b) => b.createdAt - a.createdAt)[0];
  const sentMessage = sent;

  useEffect(() => {
    setSent(false);
  }, [part.id, startMessage]);

  async function lookupBattery() {
    if (!user) {
      setIntent({ kind: "battery", target: "part", id: part.id });
      void navigate({ to: "/login" });
      return;
    }
    if (batteryBusy) return;
    setBatteryError("");
    setBatteryBusy(true);
    try {
      const found = await lookupBatteryType({
        data: { make: part.make, model: part.model, year: part.year },
      });
      setBatteryResult(found);
    } catch (error) {
      setBatteryError(error instanceof Error ? error.message : "Battery lookup is unavailable. Try again.");
    } finally {
      setBatteryBusy(false);
    }
  }

  useEffect(() => {
    if (!startLookup || startedLookup.current) return;
    startedLookup.current = true;
    onLookupStarted?.();
    void lookupBattery();
  }, [startLookup]);

  return (
    <DialogFrame
      title={part.title}
      onClose={onClose}
      media={<AdPhotos key={part.id} photos={part.photos} make={part.make} stage fill />}
      rail={<OtherParts currentId={part.id} onOpen={(id) => onOpenPart?.(id)} />}
    >
      {reviewActions}
      <BuyerPanel
        kind="part"
        id={part.id}
        title={part.title}
        price={money(part.price)}
        meta={`${placeLine(part.city, part.state)} · Fits ${part.make} ${part.model} ${part.year}`}
        description={part.description}
        image={part.photos.find((photo) => photo.trim())}
        sellerName={part.contactName || "Seller"}
        sellerDetail={placeLine(part.city, part.state)}
        sellerEmail={part.ownerEmail || part.contactEmail}
        extras={
          <>
            {part.contactPhone || part.contactEmail || part.website ? (
              <div className="mt-3 rounded-md bg-bg p-3 text-sm">
                {part.contactPhone ? (
                  <p>
                    Phone{" "}
                    <a className="font-semibold text-accent underline" href={`tel:${part.contactPhone.replace(/[^\d+]/g, "")}`}>
                      {part.contactPhone}
                    </a>
                  </p>
                ) : null}
                {part.contactEmail ? (
                  <p className={part.contactPhone ? "mt-2" : ""}>
                    Email{" "}
                    <a className="break-all font-semibold text-accent underline" href={`mailto:${part.contactEmail}`}>
                      {part.contactEmail}
                    </a>
                  </p>
                ) : null}
                {part.website ? (
                  <p className={part.contactPhone || part.contactEmail ? "mt-2" : ""}>
                    Website{" "}
                    <a className="break-all font-semibold text-accent underline" href={part.website} target="_blank" rel="noreferrer">
                      {part.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                    </a>
                  </p>
                ) : null}
              </div>
            ) : null}
            <RegionPreview state={part.state} city={part.city} pin large short />
          </>
        }
        messageId="part-message"
        text={text}
        onText={setText}
        sent={sentMessage}
        sentNote={
          part.ownerEmail || part.contactEmail
            ? "Sent. The seller will see it in Inbox when they sign in with the email on this ad. Nothing was emailed."
            : "This demo ad has no seller account, so it was not added to an inbox."
        }
        onSend={(body) => {
          if (!user) {
            onMessage();
            return;
          }
          if (!body.trim()) return;
          const sellerEmail = part.ownerEmail || part.contactEmail || "";
          if (sellerEmail) {
            addMessage({
              id: `m-${Date.now()}`,
              kind: "part",
              adId: part.id,
              adTitle: part.title,
              sellerEmail,
              buyerEmail: user.email,
              buyerName: user.name,
              text: body.trim(),
              createdAt: Date.now(),
              read: false,
            });
          }
          setText(body);
          setSent(true);
        }}
        onSeeReply={() => {
          void navigate({ to: "/inbox", search: thread ? { open: thread.id } : {} });
        }}
        allowMessage={!part.id.startsWith("listed-part-")}
      >
        {batteryBusy ? (
          <Charging className="mt-4" label="Looking up battery…" />
        ) : (
          <button type="button" className="lookup-plate glow-hover mt-4 min-h-11 px-3 text-sm" onClick={() => void lookupBattery()}>
            Look up battery type
          </button>
        )}
        {batteryError ? <p className="mt-2 text-sm text-danger">{batteryError}</p> : null}
        {batteryResult ? <BatteryResult found={batteryResult} make={part.make} model={part.model} year={String(part.year)} /> : null}
        <ReportAd kind="part" id={part.id} title={part.title} startOpen={startFlag} />
      </BuyerPanel>
    </DialogFrame>
  );
}

export function ServiceDialog({
  service,
  startFlag = false,
  onClose,
  onOpenService,
  reviewActions,
}: {
  service: Service;
  showContact: boolean;
  startFlag?: boolean;
  onClose: () => void;
  onContact: () => boolean;
  onOpenService?: (id: string) => void;
  reviewActions?: ReactNode;
}) {
  const website = serviceWebsite(service.website);
  const phone = service.phone && service.phone !== DEMO_PHONE ? service.phone : "";
  const tel = phone.replace(/[^\d+]/g, "");
  const [saved, toggleSaved] = useSaved(`service:${service.id}`);
  const [shareNote, setShareNote] = useState("");

  async function share() {
    const note = await shareAd("service", service.id, service.name, service.photos.find((photo) => photo.trim()));
    if (note) setShareNote(note);
  }

  return (
    <DialogFrame
      title={service.name}
      onClose={onClose}
      media={<AdPhotos key={service.id} photos={service.photos} make="Other" stage fill />}
      rail={<OtherServices currentId={service.id} onOpen={(id) => onOpenService?.(id)} />}
    >
      {reviewActions}
      <h2 className="text-xl font-semibold">{service.name}</h2>
      <p className="mt-1 text-sm text-muted">
        {service.serviceType === "Battery"
          ? `Pre-purchase and battery inspection · ${servicePlace(service)}`
          : service.serviceType === "Charger"
            ? `Home charger installer · ${servicePlace(service)}`
            : `${servicePlace(service)} · ${service.mobile ? "Mobile service" : "Service centre"} · ${service.serviceType}`}
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button" className="glow-hover min-h-11 rounded-md border border-border px-4 text-sm font-semibold" onClick={toggleSaved}>
          {saved ? "Saved" : "Save"}
        </button>
        <button type="button" className="glow-hover min-h-11 rounded-md border border-border px-4 text-sm font-semibold" onClick={() => void share()}>
          Share
        </button>
      </div>
      {shareNote ? <p className="mt-2 text-sm text-muted">{shareNote}</p> : null}
      <RegionPreview
        state={service.state}
        city={service.city}
        suburb={service.suburb}
        radius={service.radiusKm}
        pin={!/exploren/i.test(`${service.name} ${service.website}`)}
        sites={/exploren/i.test(`${service.name} ${service.website}`) ? EXPLOREN_SITES : undefined}
        large
        short
      />
      <div className="mt-4 grid gap-2">
        {website ? (
          <a className="text-sm break-all text-accent underline" href={website} target="_blank" rel="noreferrer">
            {service.website}
          </a>
        ) : (
          <p className="text-sm text-muted">No website listed</p>
        )}
        {phone ? (
          <p className="text-sm">
            Phone:{" "}
            <a className="text-accent underline" href={`tel:${tel}`}>
              {phone}
            </a>
          </p>
        ) : (
          <p className="text-sm text-muted">No phone number listed</p>
        )}
        {service.email && service.email !== DEMO_EMAIL ? (
          <p className="text-sm">
            Email:{" "}
            <a className="break-all text-accent underline" href={`mailto:${service.email}`}>
              {service.email}
            </a>
          </p>
        ) : null}
      </div>
      <section className="mt-5 border-t border-border pt-4">
        <h3 className="text-sm font-semibold">Description</h3>
        <p className="mt-2 text-sm">{service.note || "No description added."}</p>
      </section>
      <SellerCard name={service.name} detail={`${service.serviceType === "Battery" ? "Pre-purchase and battery inspection" : service.serviceType} · ${servicePlace(service)}`} email={service.ownerEmail || service.email} />
      <ReportAd kind="service" id={service.id} title={service.name} startOpen={startFlag} />
    </DialogFrame>
  );
}

function ReportAd({
  kind,
  id,
  title,
  startOpen,
}: {
  kind: "car" | "part" | "service";
  id: string;
  title: string;
  startOpen: boolean;
}) {
  const { user, flags, addFlag, setIntent } = useMarket();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("Fake ad");
  const [note, setNote] = useState("");
  const [done, setDone] = useState(false);
  const mine = flags.find(
    (flag) => flag.adId === id && flag.status === "open" && user && flag.reporterEmail.toLowerCase() === user.email.toLowerCase(),
  );

  useEffect(() => {
    if (startOpen && user) setOpen(true);
  }, [startOpen, user, id]);

  function begin() {
    if (!user) {
      setIntent({ kind: "flag", target: kind, id });
      void navigate({ to: "/login" });
      return;
    }
    setOpen(true);
  }

  return (
    <div className="mt-4 border-t border-border pt-3">
      {mine || done ? (
        <p className="text-sm text-muted">Reported. This ad stays up while EV Rescue checks it.</p>
      ) : (
        <button type="button" className="min-h-11 text-sm font-semibold text-muted underline" onClick={begin}>
          Report
        </button>
      )}
      {open && !mine && !done ? (
        <form
          className="mt-2 grid gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!user) return;
            addFlag({
              id: `flag-${Date.now()}`,
              kind,
              adId: id,
              adTitle: title,
              reporterEmail: user.email,
              reporterName: user.name,
              reason,
              note: note.trim(),
              createdAt: Date.now(),
              status: "open",
            });
            setDone(true);
            setOpen(false);
          }}
        >
          <label className="text-sm">
            <span className="mb-1 block font-medium">Why are you reporting this?</span>
            <select className="min-h-11 w-full rounded-md border border-border bg-bg px-3" value={reason} onChange={(event) => setReason(event.target.value)}>
              <option>Fake ad</option>
              <option>Wrong photo</option>
              <option>Offensive language</option>
              <option>Other</option>
            </select>
          </label>
          <textarea
            className="min-h-16 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm"
            placeholder="Optional details"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <button type="submit" className="glow-hover min-h-11 rounded-md border border-border px-4 text-sm font-semibold">
            Send report
          </button>
        </form>
      ) : null}
    </div>
  );
}

function MessageLine({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const field = ref.current;
    if (!field) return;
    field.style.height = "0px";
    field.style.height = `${field.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      id={id}
      rows={1}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="max-h-40 min-h-11 w-full resize-none overflow-hidden rounded-md border border-border bg-bg px-3 py-2 text-sm"
    />
  );
}
