import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const jpeg = require("jpeg-js") as {
  decode: (buf: Buffer, opts?: { useTArray?: boolean; maxResolutionInMP?: number }) => { width: number; height: number; data: Uint8Array };
  encode: (img: { data: Uint8Array; width: number; height: number }, quality: number) => { data: Uint8Array };
};

const cache = new Map<string, string>();

function keyOf(photo: string) {
  return `${photo.length}:${photo.slice(30, 70)}:${photo.slice(-24)}`;
}

function resize(src: Uint8Array, sw: number, sh: number, dw: number, dh: number) {
  const out = new Uint8Array(dw * dh * 4);
  for (let y = 0; y < dh; y += 1) {
    const sy = Math.min(sh - 1, Math.floor((y * sh) / dh));
    for (let x = 0; x < dw; x += 1) {
      const sx = Math.min(sw - 1, Math.floor((x * sw) / dw));
      const from = (sy * sw + sx) * 4;
      const to = (y * dw + x) * 4;
      out[to] = src[from];
      out[to + 1] = src[from + 1];
      out[to + 2] = src[from + 2];
      out[to + 3] = src[from + 3];
    }
  }
  return out;
}

function shrinkJpeg(photo: string) {
  const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/=\s]+)$/i.exec(photo);
  if (!match) return "";
  const decoded = jpeg.decode(Buffer.from(match[1].replace(/\s/g, ""), "base64"), { useTArray: true, maxResolutionInMP: 40 });
  const edge = 480;
  const scale = Math.min(1, edge / Math.max(decoded.width, decoded.height));
  const dw = Math.max(1, Math.round(decoded.width * scale));
  const dh = Math.max(1, Math.round(decoded.height * scale));
  const data = scale === 1 ? decoded.data : resize(decoded.data, decoded.width, decoded.height, dw, dh);
  const encoded = jpeg.encode({ data, width: dw, height: dh }, 45);
  return `data:image/jpeg;base64,${Buffer.from(encoded.data).toString("base64")}`;
}

/** Path and web photos stay as they are. Big inline photos are reduced so the site can load. */
export function slimPhotoList(photos: string[]) {
  const next: string[] = [];
  for (const photo of photos) {
    if (!photo) continue;
    if (!photo.startsWith("data:image")) {
      next.push(photo);
    } else if (photo.length < 60_000) {
      next.push(photo);
    } else {
      const key = keyOf(photo);
      let slim = cache.get(key);
      if (!slim) {
        try {
          slim = shrinkJpeg(photo);
        } catch {
          slim = "";
        }
        if (!slim || slim.length >= photo.length) slim = photo.length > 180_000 ? "" : photo;
        if (cache.size > 80) cache.clear();
        cache.set(key, slim);
      }
      if (slim) next.push(slim);
    }
    if (next.length >= 6) break;
  }
  return next;
}
