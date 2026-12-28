import { useEffect, useState } from "react";
import { canViewAd } from "@/lib/market/data";
import { loadListing } from "@/lib/market/listings";

type Kind = "car" | "part" | "service";
type Row = { id: string; review?: string };

export function useOpenedItem<T extends Row>(open: string | undefined, kind: Kind, items: T[], loaded: T | null | undefined, viewer?: string) {
  const id = open?.startsWith(`${kind}:`) ? open.slice(kind.length + 1) : "";
  const visible = (item: T | null | undefined) => (item && item.id === id && canViewAd(item, viewer) ? item : undefined);
  const known = visible(items.find((item) => item.id === id)) ?? visible(loaded);
  const [extra, setExtra] = useState<T | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!id || known) return;
    let cancel = false;
    setMissing(false);
    void loadListing({ data: `${kind}:${id}` })
      .then((row) => {
        if (cancel) return;
        const found = (kind === "car" ? row?.car : kind === "part" ? row?.part : row?.service) as T | undefined;
        if (found && canViewAd(found, viewer)) setExtra(found);
        else setMissing(true);
      })
      .catch(() => {
        if (!cancel) setMissing(true);
      });
    return () => {
      cancel = true;
    };
  }, [id, kind, known, viewer]);

  if (!id) return { item: undefined as T | undefined, status: "closed" as const };
  const item = known ?? visible(extra);
  if (item) return { item, status: "ready" as const };
  if (missing) return { item: undefined, status: "missing" as const };
  return { item: undefined, status: "loading" as const };
}
