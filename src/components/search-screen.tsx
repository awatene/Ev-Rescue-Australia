import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { TilePhoto } from "@/components/car-art";
import { Shell } from "@/components/shell";

export function SearchScreen({ title, count, noun, children }: { title: string; count: number; noun: string; children: ReactNode }) {
  return (
    <Shell>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="text-xl font-bold text-accent sm:text-2xl">{title}</h1>
        <p className="mt-1 text-sm text-muted">{count === 0 ? `No ${noun} in this search yet.` : `${count} ${noun}`}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">{children}</div>
      </main>
    </Shell>
  );
}

export function SearchCard({
  to,
  open,
  image,
  title,
  summary,
  suburb,
  price,
}: {
  to: "/cars" | "/parts" | "/workshops";
  open: string;
  image?: string;
  title: string;
  summary?: string;
  suburb: string;
  price?: string;
}) {
  return (
    <Link to={to} search={{ open }} className="overflow-hidden rounded-md border border-border bg-surface">
      <TilePhoto src={image} />
      <div className="px-3 py-2">
        <h2 className="line-clamp-1 text-sm font-semibold">{title}</h2>
        {price ? <p className="mt-1 text-sm font-semibold text-accent">{price}</p> : null}
        {summary ? <p className="mt-1 line-clamp-1 text-xs text-muted">{summary}</p> : null}
        <p className="mt-1 text-xs">{suburb}</p>
      </div>
    </Link>
  );
}
