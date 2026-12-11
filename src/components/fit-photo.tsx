/** Shows the whole photo inside the ad tile, with no cropping. */
export function FitPhoto({ src, alt = "", className = "" }: { src: string; alt?: string; className?: string }) {
  return (
    <div className={`flex aspect-[4/3] w-full items-center justify-center bg-black ${className}`}>
      <img src={src} alt={alt} className="max-h-full max-w-full object-contain" />
    </div>
  );
}
