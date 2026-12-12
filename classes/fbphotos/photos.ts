// Copying one item's photos from Facebook's CDN to the bucket.
//
// Facebook already sends them at 960 px on the long side as JPEG (`stp=dst-jpg_s960x960`), about
// 60–200 KB each, so they are stored as they come: no re-encoding (the VPS is CentOS 7 and sharp
// does not load there; jpeg-js would only spend CPU to make them worse). A name carries the
// content's hash, so a re-read that finds the same photo stores nothing new and the edge can keep a
// name forever.
import crypto from "crypto";
import type { FacebookItemPhoto } from "../facebook/item";
import type { B2Bucket } from "../media/b2";
import type { StoredPhoto } from "./types";

/** More than this is a gallery nobody scrolls; the quick view shows the first ones. */
export const FB_PHOTOS_MAX_PER_ITEM = 12;
const MAX_BYTES = 6 * 1024 * 1024;
const MIN_BYTES = 2_048;

/** The format by its first bytes; anything else (an HTML error page, a placeholder GIF) is refused. */
export function imageKind(bytes: Buffer): { ext: string; type: string } | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: "png", type: "image/png" };
  if (bytes.length >= 12 && bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP") return { ext: "webp", type: "image/webp" };
  return null;
}

/** `<prefix>/<id>/<sha1 prefix>.<ext>`: `fb` for Marketplace items, `fbg` for group posts. */
export const photoName = (itemId: string, bytes: Buffer, ext: string, prefix = "fb"): string =>
  `${prefix}/${itemId}/${crypto.createHash("sha1").update(bytes).digest("hex").slice(0, 16)}.${ext}`;

/** Only Facebook's own CDN: the job never fetches a URL a page could point anywhere. */
export const isFacebookCdn = (uri: string): boolean => {
  try {
    const url = new URL(uri);
    return url.protocol === "https:" && (/\.fbcdn\.net$/.test(url.hostname) || url.hostname === "fbcdn.net");
  } catch {
    return false;
  }
};

async function download(uri: string, fetcher: typeof fetch): Promise<Buffer | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetcher(uri, { signal: controller.signal, redirect: "error" });
    if (!response.ok) return null;
    const declared = Number(response.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > MAX_BYTES) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    return bytes.length >= MIN_BYTES && bytes.length <= MAX_BYTES ? bytes : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface MirrorResult {
  photos: StoredPhoto[];
  /** Photos Facebook listed that could not be copied (download or upload failed). */
  failed: number;
}

/**
 * Copies the item's photos in their order. A photo already stored under the same name (same bytes)
 * is reused, not uploaded again.
 */
export async function mirrorPhotos(
  itemId: string,
  photos: readonly FacebookItemPhoto[],
  bucket: Pick<B2Bucket, "put">,
  previous: readonly StoredPhoto[],
  fetcher: typeof fetch = fetch,
  options: { prefix?: string; max?: number } = {},
): Promise<MirrorResult> {
  const known = new Map(previous.map(photo => [photo.name, photo]));
  const out: StoredPhoto[] = [];
  let failed = 0;
  for (const photo of photos.filter(candidate => isFacebookCdn(candidate.uri)).slice(0, options.max ?? FB_PHOTOS_MAX_PER_ITEM)) {
    const bytes = await download(photo.uri, fetcher);
    const kind = bytes ? imageKind(bytes) : null;
    if (!bytes || !kind) {
      failed++;
      continue;
    }
    const name = photoName(itemId, bytes, kind.ext, options.prefix);
    if (out.some(stored => stored.name === name)) continue;
    const reused = known.get(name);
    if (reused) {
      out.push(reused);
      continue;
    }
    try {
      const file = await bucket.put(name, bytes, kind.type);
      out.push({ name, fileId: file.fileId, width: photo.width, height: photo.height, bytes: bytes.length });
    } catch {
      failed++;
    }
  }
  return { photos: out, failed };
}
