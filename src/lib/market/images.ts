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
  const scale = Math.min(1, MAX_EDGE / Math.max(sourceWidth, sourceHeight, 1));
  let width = Math.max(1, Math.round(sourceWidth * scale));
  let height = Math.max(1, Math.round(sourceHeight * scale));
  let quality = 0.82;
  let url = draw(source, width, height, quality);
  while (url.length > MAX_URL && quality > 0.46) {
    quality = Math.round((quality - 0.08) * 100) / 100;
    url = draw(source, width, height, quality);
  }
  if (url.length > MAX_URL) {
    width = Math.max(1, Math.round(width * 0.7));
    height = Math.max(1, Math.round(height * 0.7));
    url = draw(source, width, height, 0.62);
  }
  return url;
}

function draw(source: CanvasImageSource, width: number, height: number, quality: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, width, height);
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