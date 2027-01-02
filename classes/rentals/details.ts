import * as cheerio from "cheerio";
import { withoutPhones } from "../phoneText";
import { plainDigits } from "../plainDigits";
import { publicTitle } from "../publicText";
import { flatten, parseMoney } from "./normalize";
import type { RentalOfferDetails } from "./types";

/** What one advert's text may weigh: the longest read until 2027-01-01 had about 5,000 characters. */
export const ADVERT_TEXT_MAX = 8_000;

/**
 * An address without «http»: «automotora.com.uy/stock», «api.whatsapp.com/send?phone=…», «linktr.ee/x»,
 * «wa.me/598…». A short-link ending (`.ee`, `.me`, `.ly`) counts only with something after its slash.
 */
const BARE_LINK = /(?<![\p{L}\p{N}@._-])(?:[a-z0-9][a-z0-9-]*\.)+(?:(?:com|net|org)(?:\.[a-z]{2})?|uy)(?![\p{L}\p{N}])(?:\/[^\s<>]*)?|(?<![\p{L}\p{N}@._-])(?:[a-z0-9][a-z0-9-]*\.)+(?:ee|me|ly|gl|to|page|link|app|io|co|bio)\/[^\s<>]+/giu;

/**
 * The advert's text as its seller wrote it, without HTML, scripts, links or contact data. Every other
 * word, figure and line break stays: the pages publish it as the seller's own.
 */
export function rentalDescription(value: unknown, limit = ADVERT_TEXT_MAX): string {
  if (typeof value !== "string" || !value.trim()) return "";
  // Bound parsing work as well as storage; descriptions are data, not executable markup.
  const $ = cheerio.load(value.slice(0, 40_000), {}, false);
  $("script,style,iframe,object,svg,form,template,noscript").remove();
  $("a[href^='mailto:'],a[href^='tel:']").remove();
  $("br").replaceWith("\n");
  $("p,div,li,h1,h2,h3,h4,section").append("\n");
  const plain = plainDigits($.root().text())
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .replace(/\b[A-Z0-9._%+-]+\s*@\s*[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "")
    .replace(/(?:https?:\/\/|www\.)[^\s<>]+/gi, "")
    .replace(BARE_LINK, "")
    // Before the phones: two spaces inside one hide it from a rule that expects one.
    .replace(/[ \t\u00A0]+/g, " ");
  return withoutPhones(plain)
    .replace(/\B@[\p{L}\p{N}_.]{3,}/gu, "")
    .replace(/[ \t\u00A0]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, Math.max(0, limit))
    .trim();
}

/** The advert's own title without the seller's phone; a title that was only a phone is unnamed. */
export function publicRentalTitle(title: string): string {
  return publicTitle(title) || (title ? "Aviso de alquiler" : "");
}

/**
 * Photos kept per advert. 12 until 2026-10-09, when the InfoCasas and El País adverts were found
 * stored at exactly 12: their galleries arrived cut. 40 holds every photo of the adverts sampled that
 * day (the largest had 29) and still bounds what one advert can store.
 */
export const RENTAL_IMAGES_PER_OFFER = 40;

/** Property media only. Reject executable URLs, credentials and local-network targets. */
export function rentalImages(values: readonly unknown[]): string[] {
  const images = new Set<string>();
  for (const value of values) {
    if (typeof value !== "string" || value.length > 2_048) continue;
    try {
      const url = new URL(value);
      if (!/^https?:$/.test(url.protocol) || url.username || url.password) continue;
      const host = url.hostname.toLowerCase();
      if (!host.includes(".") || host.endsWith(".local") || host.endsWith(".localhost") ||
        /^(?:\d{1,3}\.){3}\d{1,3}$/.test(host) || host.startsWith("[")) continue;
      // Signed image links are valid media; do not rewrite their query parameters.
      url.hash = "";
      images.add(url.href);
      if (images.size === RENTAL_IMAGES_PER_OFFER) break;
    } catch { /* An invalid image URL is simply unavailable. */ }
  }
  return [...images];
}

const area = (value: unknown): number | null => {
  if (value == null || typeof value === "boolean" || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 1 && number <= 1_000_000 ? number : null;
};

/** Some imported feeds name a hectare count `landAreaM2` without converting its units. */
function checkedLandArea(value: unknown, originalText: string, allowRounded = false): number | null {
  const squareMetres = area(value);
  if (squareMetres === null) return null;
  const text = flatten(originalText);
  for (const match of text.matchAll(/\b(\d[\d.,]*)\s*(?:hectareas?|hectares?|has?)\b/g)) {
    const hectares = parseMoney(match[1]);
    // The same numerical amount in hectares cannot also be that amount in m². Withhold the
    // conflicted field rather than inventing a corrected value. Already converted values stay.
    if (hectares !== null && (
      Math.abs(squareMetres - hectares) < 0.000001 ||
      (allowRounded && Number.isInteger(squareMetres) &&
        (squareMetres === Math.trunc(hectares) || squareMetres === Math.round(hectares)))
    )) return null;
  }
  return squareMetres;
}

/** A terrain's general/total surface can also be an imported, rounded hectare quantity. */
export function checkedRentalArea(value: unknown, originalText: unknown, propertyType?: string): number | null {
  return propertyType === "terreno"
    ? checkedLandArea(value, rentalDescription(originalText), true)
    : area(value);
}

/** Fields are deliberately explicit so unknown publisher metadata cannot leak via object spread. */
export function rentalOfferDetails(input: {
  description?: unknown;
  images?: readonly unknown[];
  builtArea?: unknown;
  totalArea?: unknown;
  landArea?: unknown;
  terraceArea?: unknown;
  amenities?: readonly unknown[];
  guaranteeText?: unknown;
}, originalText?: unknown, propertyType?: string): RentalOfferDetails {
  const description = rentalDescription(input.description);
  const landEvidence = `${description}\n${rentalDescription(originalText ?? input.description)}`;
  return {
    description,
    images: rentalImages(input.images || []),
    builtArea: area(input.builtArea),
    totalArea: checkedRentalArea(input.totalArea, landEvidence, propertyType),
    landArea: checkedLandArea(input.landArea, landEvidence),
    terraceArea: area(input.terraceArea),
    amenities: [...new Set((input.amenities || [])
      .filter((value): value is string => typeof value === "string")
      .map(value => rentalDescription(value, 80).replace(/\s+/g, " "))
      .filter(value => value.length >= 2))].slice(0, 32),
    guaranteeText: rentalDescription(input.guaranteeText, 600),
  };
}
