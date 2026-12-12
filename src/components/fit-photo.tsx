import { useState } from "react";

/** The tile is the photo's own shape, so the whole picture fills it. */
export function FitPhoto({ src, alt = "", className = "" }: { src: string; alt?: string; className?: string }) {
  const [ratio, setRatio] = useState(16 / 9);
  return (
    <div className={`relative w-full overflow-hidden bg-black ${className}`} style={{ aspectRatio: String(ratio) }}>
      <img
        src={src}
        alt={alt}
        className="absolute inset-0 h-full w-full object-contain"
        onLoad={(event) => {
          const image = event.currentTarget;
          if (image.naturalWidth > 0 && image.naturalHeight > 0) setRatio(image.naturalWidth / image.naturalHeight);
        }}
      />
    </div>
  );
}
