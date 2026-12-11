import { useState } from "react";

/** Whole photo, sized to its own height so it fills the tile vertically. */
export function FitPhoto({ src, alt = "", className = "" }: { src: string; alt?: string; className?: string }) {
  const [ratio, setRatio] = useState(3 / 4);
  return (
    <img
      src={src}
      alt={alt}
      className={`block w-full bg-black object-contain ${className}`}
      style={{ aspectRatio: String(ratio) }}
      onLoad={(event) => {
        const image = event.currentTarget;
        if (image.naturalWidth > 0 && image.naturalHeight > 0) setRatio(image.naturalWidth / image.naturalHeight);
      }}
    />
  );
}
