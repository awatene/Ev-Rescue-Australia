/** Whole photo, fitted inside the ad tile window. */
export function FitPhoto({ src, alt = "", className = "" }: { src: string; alt?: string; className?: string }) {
  return (
    <div className={`relative h-56 w-full overflow-hidden bg-black sm:h-64 ${className}`}>
      <img src={src} alt={alt} className="absolute inset-0 h-full w-full object-contain" />
    </div>
  );
}
