// The image that goes with every post the site publishes through IFTTT (LinkedIn, X): what the card
// says, how it travels in a URL and how the URL is signed. PURE: no network, no database.
//
// The app (`app/server/utils/socialCardUrl.ts`) builds the card next to the post, signs it and puts
// the URL in the feed's <enclosure>; IFTTT hands that URL to LinkedIn/X; the API renders it
// (`GET /social-card/<payload>.<sig>.png`, index.ts). The card travels IN the URL, so the figures on
// the image are exactly the figures in the text of the same post: the image is never recomputed
// from a fresher snapshot that could disagree with the tweet it goes with.
//
// The signature is what keeps anyone else from rendering "dólar a $ 10" under our name: without
// `SOCIAL_CARD_SECRET` (the same value in the root .env and in app/.env) nothing renders.
//
// The app holds a twin of the encoding and signing (`app/utils/socialCards.ts` +
// `app/server/utils/socialCardUrl.ts`); both test suites pin the same vector, so a change on one side
// that the other does not follow fails a test instead of breaking every image.
import { createHmac, timingSafeEqual } from "crypto";

/** One data row: what it is, the figure, and optionally where (a casa de cambio, the BROU). */
export type CardRow = [label: string, value: string, where?: string];

export interface SocialCard {
  v: 1;
  /** Background key in `socialbackgrounds` (`x-guia:<id>`, `li:<id>`, `dato:dolar:3`, `video:<slug>`). */
  bg?: string;
  /** Small line above the title ("Dólar hoy · lunes 30/11"). */
  k?: string;
  /** Title, when the post has one of its own (the data posts: "El dólar subió 30 centésimos"). */
  t?: string;
  /** Otherwise the post's first sentence, written by hand: nothing on a card is generated text. */
  f?: string;
  /** Up to three data rows, for the posts that carry figures. */
  r?: CardRow[];
}

export const CARD_LIMITS = {
  bg: 80,
  kicker: 60,
  title: 140,
  rows: 3,
  label: 40,
  value: 24,
  where: 40,
} as const;

const b64url = (buf: Buffer): string => buf.toString("base64url");

/** Signature length in base64url characters (132 bits): plenty for a URL nobody can enumerate. */
export const SIG_LENGTH = 22;

export function encodeCard(card: SocialCard): string {
  return b64url(Buffer.from(JSON.stringify(card), "utf8"));
}

export function signPayload(payload: string, secret: string): string {
  return b64url(createHmac("sha256", secret).update(payload).digest()).slice(0, SIG_LENGTH);
}

const str = (v: unknown, max: number): string | undefined => {
  if (typeof v !== "string") return undefined;
  const s = v.replace(/\s+/g, " ").trim();
  return s ? s.slice(0, max) : undefined;
};

/**
 * Parses and bounds a card. Anything malformed is dropped, not rejected: the signature already
 * proves the app wrote it, so a field the renderer cannot use is a bug to survive, not an attack.
 */
export function normalizeCard(raw: unknown): SocialCard | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (o.v !== 1) return null;
  const card: SocialCard = { v: 1 };
  const bg = str(o.bg, CARD_LIMITS.bg);
  if (bg && /^[a-z0-9:_-]+$/i.test(bg)) card.bg = bg;
  const k = str(o.k, CARD_LIMITS.kicker);
  if (k) card.k = k;
  const t = str(o.t, CARD_LIMITS.title);
  if (t) card.t = t;
  const f = str(o.f, CARD_LIMITS.title);
  if (f) card.f = f;
  if (Array.isArray(o.r)) {
    const rows: CardRow[] = [];
    for (const row of o.r) {
      if (rows.length >= CARD_LIMITS.rows) break;
      if (!Array.isArray(row)) continue;
      const label = str(row[0], CARD_LIMITS.label);
      const value = str(row[1], CARD_LIMITS.value);
      if (!label || !value) continue;
      const where = str(row[2], CARD_LIMITS.where);
      rows.push(where ? [label, value, where] : [label, value]);
    }
    if (rows.length) card.r = rows;
  }
  return card;
}

/**
 * `<payload>.<sig>.png` → the card, or null when the signature does not match (or there is no
 * secret: an unsigned card is never rendered).
 */
export function verifyCardFile(file: string, secret: string | undefined): SocialCard | null {
  if (!secret) return null;
  const m = /^([A-Za-z0-9_-]{4,2000})\.([A-Za-z0-9_-]{22})\.png$/.exec(file);
  if (!m) return null;
  const [, payload, sig] = m;
  const expected = Buffer.from(signPayload(payload, secret));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    return normalizeCard(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
  } catch {
    return null;
  }
}

/** The title that goes on the image: the card's own, or the post's first sentence. */
export function cardTitle(card: SocialCard): string {
  return card.t || card.f || "Cotizaciones de más de 40 casas de cambio";
}
