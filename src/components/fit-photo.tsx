import { useState } from "react";

/** Shows the whole photo, upright or sideways, without cropping it to a fixed frame. */
export function FitPhoto({ src, alt = "", className = "" }: { src: string; alt?: string; className?: string }) {
  const [ratio, setRatio] = useState(4 / 3);
  const portrait = ratio < 1;
  return (
    <img
      src={src}
      alt={alt}
      className={`block bg-black object-contain ${className}`}
      style={{
        aspectRatio: String(ratio),
        width: portrait ? "min(100%, 26rem)" : "100%",
        marginInline: portrait ? "auto" : undefined,
      }}
      onLoad={(event) => {
        const image = event.currentTarget;
        if (image.naturalWidth > 0 && image.naturalHeight > 0) setRatio(image.naturalWidth / image.naturalHeight);
      }}
    />
  );
}
