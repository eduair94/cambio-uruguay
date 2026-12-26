// PURE. How each portal answers about one advert, given its number. Not seeing an advert proves nothing
// (our harvests are samples), and each portal says "it is gone" its own way, so each was measured with
// adverts we stopped seeing and live ones as a control. See docs/app/AVISOS_VENDIDOS.md.
//
// InfoCasas (2026-12-25): a deleted advert redirects to its search page with `?addeletedid=<id>`.
// Casasweb (2026-12-26): it redirects to the listing of the advert's type and zone, or answers 404.
// Gallito, which took over El País' adverts (2026-12-26): 410, or a page that reads "Este aviso ya no
//   está disponible. Lo dieron de baja". A live advert redirects to its own address.
//
// Mercado Libre's rentals are not here: its security wall answers for live adverts too.
import * as cheerio from "cheerio";
import { casaswebReference, casaswebTitleNames } from "../rentals/casaswebContacts";
import { PORTAL_HEADERS } from "../rentals/sources/elpais";

/** `unclear`: it answered, but not about the advert. Some deleted ones redirect to a bare list. */
export type ClosedAnswer = "down" | "up" | "unclear";

export interface PortalReply {
  status: number;
  location: string | null;
  /** Only of a 200, and only when the portal's verdict needs it. */
  body: string;
}

const BOT = { "user-agent": "CambioUruguayBot/1.0 (+https://cambio-uruguay.com; closed adverts; contact via site)" };

export const infocasasNumber = (id: string): string | null => /(?:^|:)infocasas:(\d{4,12})$/.exec(id)?.[1] ?? null;

function targetOf(location: string, host: string): URL | null {
  try {
    const target = new URL(location, `https://www.${host}`);
    return target.hostname === host || target.hostname.endsWith(`.${host}`) ? target : null;
  } catch {
    return null;
  }
}

const redirected = ({ status, location }: Pick<PortalReply, "status" | "location">, host: string): URL | null =>
  status >= 300 && status < 400 && location ? targetOf(location, host) : null;

/** A 404 is unclear: it is also what every advert would say the day the portal drops this address. */
export function infocasasVerdict(number: string, reply: PortalReply): ClosedAnswer {
  const target = redirected(reply, "infocasas.com.uy");
  if (target?.searchParams.get("addeletedid") === number) return "down";
  return target?.pathname.split("/").includes(number) ? "up" : "unclear";
}

/** Neither its 404 nor its redirect names the advert: see `needsControl`. */
export function casaswebVerdict(reference: string, reply: PortalReply): ClosedAnswer {
  if (reply.status === 404 || reply.status === 410) return "down";
  if (reply.status === 200) return casaswebTitleNames(cheerio.load(reply.body)("title").first().text(), reference) ? "up" : "unclear";
  const target = redirected(reply, "casasweb.com");
  if (!target) return "unclear";
  if (target.pathname.endsWith(reference)) return "up";
  return /^\/(?:alquiler|venta)\/[a-z-]+/.test(target.pathname) ? "down" : "unclear";
}

/** Unclear: a 404 (an id that never existed) and the empty 200 page it also gives to a malformed id. */
export function gallitoVerdict(id: string, reply: PortalReply): ClosedAnswer {
  if (reply.status === 410) return "down";
  if (reply.status === 200) return /Este aviso ya no está disponible<\/h1>\s*<p[^>]*>\s*Lo dieron de baja/.test(reply.body) ? "down" : "unclear";
  const target = redirected(reply, "gallito.com.uy");
  return target && !target.pathname.includes(id) && /-inmuebles-\d+$/.test(target.pathname) ? "up" : "unclear";
}

export interface ClosedPortal {
  key: "infocasas" | "casasweb" | "elpais";
  /** The advert's own number there, from the id of a rental or of a sale; `null` when it is not its. */
  number: (id: string) => string | null;
  url: (number: string) => string;
  headers: Record<string, string>;
  verdict: (number: string, reply: PortalReply) => ClosedAnswer;
  /** Questions in one run. The portals are asked at the same time, each one question after another. */
  max: number;
  gapMs: number;
  /**
   * Its "down" does not name the advert, so it would also be the answer to everything the day the portal
   * changes its addresses: a run believes it only after an advert still published answered "up".
   */
  needsControl?: boolean;
}

export const CLOSED_PORTALS: readonly ClosedPortal[] = [
  // Any slug works: the number decides, and a live advert redirects to its own address.
  { key: "infocasas", number: infocasasNumber, url: number => `https://www.infocasas.com.uy/aviso/${number}`, headers: BOT, verdict: infocasasVerdict, max: 240, gapMs: 1_000 },
  { key: "casasweb", number: id => casaswebReference(id.replace(/^sale:/, "")), url: number => `https://casasweb.com/${number}`, headers: BOT, verdict: casaswebVerdict, max: 120, gapMs: 2_000, needsControl: true },
  // It answered 429 after some fifty questions at one and a half a second.
  { key: "elpais", number: id => /^elpais:([0-9a-f]{24})$/.exec(id)?.[1] ?? null, url: number => `https://www.gallito.com.uy/property/${number}`, headers: { ...PORTAL_HEADERS, accept: "text/html" }, verdict: gallitoVerdict, max: 120, gapMs: 3_000, needsControl: true },
];

/** `infocasas:194375371`, `casasweb:CW257540`: how an answer is kept, the same for a rental and a sale. */
export function checkId(id: string): string | null {
  for (const portal of CLOSED_PORTALS) {
    const number = portal.number(id);
    if (number) return `${portal.key}:${number}`;
  }
  return null;
}

/** `null` when the portal refused to answer (blocked or failing): nothing is learned of the advert. */
export function portalAnswer(portal: ClosedPortal, number: string, reply: PortalReply): ClosedAnswer | null {
  const { status } = reply;
  return status === 401 || status === 403 || status === 429 || status >= 500 ? null : portal.verdict(number, reply);
}
