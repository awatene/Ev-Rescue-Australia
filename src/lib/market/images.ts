const MAX_EDGE = 1600;
const MAX_URL = 280_000;

export async function shrinkImage(file: File): Promise<string> {
  try {
    const bitmap = await createImageBitmap(file);
    try {
      return await packedCanvas(bitmap, bitmap.width, bitmap.height);
    } finally {
      bitmap.close();
    }
  } catch {
    const raw = await readFile(file);
    return packDataUrl(raw);
  }
}

/** Keep photos small enough to store and show on the approval page and the live ad. */
export async function packPhotos(photos: string[]) {
  const next: string[] = [];
  for (const photo of photos) {
    if (photo.startsWith("https://") || photo.startsWith("/")) {
      next.push(photo);
      continue;
    }
    if (!photo.startsWith("data:image")) continue;
    const packed = photo.length <= MAX_URL ? photo : await packDataUrl(photo);
    if (packed.startsWith("data:image")) next.push(packed);
  }
  return next.slice(0, 10);
}

async function packDataUrl(url: string) {
  if (!url.startsWith("data:image")) return "";
  const image = await loadImage(url);
  if (!image) return url.startsWith("data:image/jpeg") || url.startsWith("data:image/png") || url.startsWith("data:image/webp") ? url : "";
  return packedCanvas(image, image.naturalWidth || image.width, image.naturalHeight || image.height);
}

async function packedCanvas(source: CanvasImageSource, sourceWidth: number, sourceHeight: number) {
  const width = Math.max(1, sourceWidth);
  const height = Math.max(1, sourceHeight);
  let size = Math.max(1, Math.round(Math.min(width, height, MAX_EDGE)));
  let quality = 0.82;
  let url = drawSquare(source, width, height, size, quality);
  while (url.length > MAX_URL && quality > 0.46) {
    quality = Math.round((quality - 0.08) * 100) / 100;
    url = drawSquare(source, width, height, size, quality);
  }
  if (url.length > MAX_URL) {
    size = Math.max(1, Math.round(size * 0.7));
    url = drawSquare(source, width, height, size, 0.62);
  }
  return url;
}

function drawSquare(source: CanvasImageSource, sourceWidth: number, sourceHeight: number, size: number, quality: number) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  const crop = Math.min(sourceWidth, sourceHeight);
  const sx = (sourceWidth - crop) / 2;
  const sy = (sourceHeight - crop) / 2;
  ctx.drawImage(source, sx, sy, crop, crop, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", quality);
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

function readFile(file: File) {
  return new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });
}