import { useState } from "react";
import { Zap } from "lucide-react";

export function WriteOffTag({ className = "", pinned = false }: { className?: string; pinned?: boolean }) {
  const [open, setOpen] = useState(false);
  const showing = pinned || open;
  if (pinned) {
    return (
      <span className={`sale-tag inline-flex items-center gap-1 ${className}`}>
        <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Repaired write off
      </span>
    );
  }
  return (
    <span
      role="button"
      tabIndex={0}
      className={`group/wo inline-flex items-center ${className}`}
      title="Repaired write off"
      aria-pressed={open}
      onClick={(event) => {
        event.stopPropagation();
        setOpen((value) => !value);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        event.stopPropagation();
        setOpen((value) => !value);
      }}
    >
      <span className={`flex h-6 w-6 items-center justify-center ${showing ? "hidden" : "group-hover/wo:hidden"}`}>
        <Zap
          className="h-[0.675rem] w-[0.675rem] shrink-0 fill-[#fbbf24] text-[#9a3412] drop-shadow-[0_1px_1px_rgba(15,23,42,0.9)]"
          strokeWidth={2.5}
          aria-hidden="true"
        />
      </span>
      <span className={`sale-tag items-center gap-1 ${showing ? "inline-flex" : "hidden group-hover/wo:inline-flex"}`}>
        <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Repaired write off
      </span>
      <span className="sr-only">Repaired write off</span>
    </span>
  );
}