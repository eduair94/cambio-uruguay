// `GET /social-card/<payload>.<sig>.png`: draws the card a post carries (see card.ts and render.ts).
//
// Immutable by construction: the URL carries every word and figure on the card, so a given URL
// always draws the same picture and Cloudflare can keep it for a year. The one exception is a card
// asked for before its engraving existed: that answer is the plain-paper version and is cached for
// an hour only, so the engraving shows up once the job has drawn it.
import type { Request, Response } from "express";
import { appDbConfigured } from "../appdb";
import { verifyCardFile } from "./card";
import { SocialBackground } from "./model";
import { renderCardPng } from "./render";

interface CachedBackground {
  image: Buffer | null;
  at: number;
}

const BACKGROUND_TTL_MS = 10 * 60_000;
const MAX_CACHED = 60;
const backgrounds = new Map<string, CachedBackground>();

async function loadBackground(key: string | undefined): Promise<CachedBackground> {
  const empty = { image: null, at: Date.now() };
  if (!key || !appDbConfigured()) return empty;
  const hit = backgrounds.get(key);
  if (hit && Date.now() - hit.at < BACKGROUND_TTL_MS) return hit;
  try {
    // Not `.lean()`: lean hands back a BSON Binary; the hydrated document casts it to a Buffer.
    const doc = await SocialBackground.findOne({ key }, { _id: 0, image: 1 });
    const image = doc?.image && Buffer.isBuffer(doc.image) && doc.image.length > 0 ? doc.image : null;
    const entry = { image, at: Date.now() };
    if (backgrounds.size >= MAX_CACHED) backgrounds.delete(backgrounds.keys().next().value as string);
    backgrounds.set(key, entry);
    return entry;
  } catch (error) {
    console.warn(`[social-card] fondo ${key} no disponible: ${(error as Error).message}`);
    return empty;
  }
}

export async function socialCardHandler(req: Request, res: Response): Promise<void> {
  const card = verifyCardFile(String(req.params.file ?? ""), process.env.SOCIAL_CARD_SECRET);
  if (!card) {
    res.status(404).set("Cache-Control", "public, max-age=300").type("text/plain").send("not found");
    return;
  }
  const bg = await loadBackground(card.bg);
  const png = await renderCardPng({ card, background: bg.image });
  const final = !card.bg || bg.image !== null;
  res.set({
    "Content-Type": "image/png",
    "Cache-Control": final
      ? "public, max-age=31536000, s-maxage=31536000, immutable"
      : "public, max-age=3600, s-maxage=3600",
    "X-Robots-Tag": "noindex",
  });
  res.send(png);
}
