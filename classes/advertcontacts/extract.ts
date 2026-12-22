// The phone a seller wrote in their own advert, taken out of the raw text BEFORE the cleaners remove
// it from what the site publishes (classes/publicText.ts, classes/rentals/details.ts).
//
// Until 2026-12-22 those cleaners simply dropped the number: the title was right on the page and the
// contact was lost for good. The number now goes to the private `advertcontacts` collection, which
// feeds the third lead desk the way `carcontacts` and `propertycontacts` feed the other two.
import { phonesInText } from "../autos/contacts/phones";
import { plainDigits } from "../plainDigits";

export type AdvertSource = "facebook" | "mercadolibre";

/** An advert's raw words, as the portal served them. */
export interface AdvertText {
  /** `fb:<item id>` or `ml:<MLU id>`: one advert is one document, whichever directory lists it. */
  advertId: string;
  source: AdvertSource;
  url: string;
  texts: ReadonlyArray<string | null | undefined>;
  /** When the text was read, ISO or `YYYY-MM-DD`. */
  observedAt: string;
}

export interface AdvertContact {
  advertId: string;
  source: AdvertSource;
  url: string;
  /** The first one written: what a list row shows. */
  phone: string;
  phones: string[];
  observedAt: string;
}

export const ADVERT_PHONES_MAX = 3;

/** Uruguayan phones of a text, in the order they were written, emoji and fancy digits included. */
export const phonesOf = (text: string | null | undefined): string[] =>
  text ? phonesInText(plainDigits(text), { max: ADVERT_PHONES_MAX }).map((phone) => phone.value) : [];

/** A day becomes its noon, never a moment that has not happened yet. */
export function observedIso(value: string, now = new Date()): string {
  const parsed = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00.000Z` : value);
  return new Date(Number.isFinite(parsed) ? Math.min(parsed, now.getTime()) : now.getTime()).toISOString();
}

export function contactOf(advert: AdvertText, now = new Date()): AdvertContact | null {
  const phones = [...new Set(advert.texts.flatMap(phonesOf))].slice(0, ADVERT_PHONES_MAX);
  if (!phones.length) return null;
  const { advertId, source, url } = advert;
  return { advertId, source, url, phone: phones[0]!, phones, observedAt: observedIso(advert.observedAt, now) };
}

const contactsOf = (adverts: readonly AdvertText[], now?: Date): AdvertContact[] =>
  adverts.map((advert) => contactOf(advert, now)).filter((contact): contact is AdvertContact => contact !== null);

/** `fb:123`, `fb-123`, `facebook:123` → `fb:123`; null for anything that is not a Marketplace item. */
export function facebookAdvertId(value: string): string | null {
  const id = /^(?:(?:fb|facebook)[:-])?(\d{6,20})$/.exec(value)?.[1];
  return id ? `fb:${id}` : null;
}

export const facebookAdvertUrl = (advertId: string): string =>
  `https://www.facebook.com/marketplace/item/${advertId.slice(3)}/`;

/** The contacts in the titles of a harvest (or of stored rows): Marketplace only, like the cleaner. */
export function facebookTitleContacts(
  rows: ReadonlyArray<{ listingId: string; source?: string; title: string; observedAt?: string; lastSeen?: string }>,
  now?: Date
): AdvertContact[] {
  return contactsOf(
    rows.flatMap((row) => {
      if (row.source !== undefined && row.source !== "facebook") return [];
      const advertId = facebookAdvertId(row.listingId);
      if (!advertId || typeof row.title !== "string") return [];
      return [{
        advertId,
        source: "facebook" as const,
        url: facebookAdvertUrl(advertId),
        texts: [row.title],
        observedAt: row.observedAt ?? row.lastSeen ?? "",
      }];
    }),
    now
  );
}
