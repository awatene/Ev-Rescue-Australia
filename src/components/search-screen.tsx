import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Shell } from "@/components/shell";
import { money } from "@/lib/market/data";

export function SearchScreen({ title, count, noun, children }: { title: string; count: number; noun: string; children: ReactNode }) {
  return (
    <Shell>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="text-xl font-bold text-accent sm:text-2xl">{title}</h1>
        <p className="mt-1 text-sm text-muted">{count === 0 ? `No ${noun} in this search yet.` : `${count} ${noun}`}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
      </main>
    </Shell>
  );
}

export function SearchCard({
  to,
  open,
  image,
  title,
  detail,
  price,
}: {
  to: "/cars" | "/parts" | "/workshops";
  open: string;
  image?: string;
  title: string;
  detail: string;
  price?: number;
}) {
  return (
    <Link to={to} search={{ open }} className="overflow-hidden rounded-md border border-border bg-surface">
      {image ? (
        <div className="relative h-56 w-full overflow-hidden bg-black sm:h-64">
          <img src={image} alt="" className="absolute inset-0 h-full w-full object-contain" />
        </div>
      ) : (
        <div className="h-56 bg-surface sm:h-64" />
      )}
      <div className="p-4">
        <h2 className="font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted">{detail}</p>
        {price != null ? <p className="mt-1 font-bold text-accent">{money(price)}</p> : null}
      </div>
    </Link>
  );
}
