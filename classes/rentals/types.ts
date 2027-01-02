import type { RentalAdvertFacts } from "../advertfacts";
import type { RentalGuarantee } from "./guarantees";

// Shared shapes for the rental directory (/alquileres-uruguay).
//
// The unit the site publishes is a PROPERTY, not a listing: the same apartment is posted by three
// inmobiliarias on two portals, and showing it three times is the single thing that makes a rental
// aggregator useless. So a `RentalProperty` owns N `RentalOffer`s — one per (source, listingId) —
// exactly like the chair directory owns one product with many seller offers.
//
// Everything here is plain data (no mongoose, no Vue): the app mirrors these types in
// `app/utils/rentals.ts` and the parity test keeps the two schemas in step.

/** Portals we read. Coverage limitations are published in the per-source run note. */
export type RentalSource = "mercadolibre" | "infocasas" | "facebook" | "casasweb" | "elpais" | "tiktok" | "instagram" | "facebookreels" | "alquileresuy";

export const RENTAL_SOURCES: readonly RentalSource[] = ["mercadolibre", "infocasas", "facebook", "casasweb", "elpais", "tiktok", "instagram", "facebookreels", "alquileresuy"];

export const RENTAL_SOURCE_LABEL: Record<RentalSource, string> = {
  mercadolibre: "Mercado Libre",
  infocasas: "InfoCasas",
  facebook: "Facebook Marketplace",
  casasweb: "Casasweb",
  elpais: "Inmuebles El País",
  tiktok: "TikTok",
  instagram: "Instagram",
  facebookreels: "Facebook Reels",
  alquileresuy: "alquileres.uy",
};

/**
 * What kind of thing is being rented. Kept coarse on purpose: the portals disagree about the
 * long tail (`penthouse`, `dúplex`, `monoambiente`) and a filter nobody can reason about is worse
 * than no filter. `otro` is the honest bucket, never a guess.
 */
export type RentalPropertyType = "apartamento" | "casa" | "habitacion" | "local" | "oficina" | "garaje" | "terreno" | "otro";

export const RENTAL_PROPERTY_TYPES: readonly RentalPropertyType[] = [
  "apartamento",
  "casa",
  "habitacion",
  "local",
  "oficina",
  "garaje",
  "terreno",
  "otro",
];

/** Who is publishing: an agency, a private owner, or unknown. */
export type RentalSellerType = "inmobiliaria" | "particular" | "desconocido";

/** Source-owned business identity. Names, domains and phones never join agencies. */
export interface RentalAgency {
  version: 1;
  key: string;
  name: string;
  profileUrl: string;
  listingsUrl?: string;
  observedAt: string;
}

export interface RentalPublicContact {
  version: 1;
  name: string;
  channels: Array<{
    kind: "phone" | "whatsapp" | "email" | "website" | "profile";
    value: string;
    sourceUrl: string;
    observedAt: string;
  }>;
}

export interface RentalOwnerDirect {
  declared: true;
  evidence: "source_field" | "advert_text";
  sourceUrl: string;
  observedAt: string;
}

/** Undefined: not inspected. Null: inspected and absent/withdrawn. Never property-wide. */
export interface RentalAdvertiserFields {
  agency?: RentalAgency | null;
  publicContact?: RentalPublicContact | null;
  ownerDirect?: RentalOwnerDirect | null;
}

export type RentalCurrency = "UYU" | "USD";

/** A contract period an advert offers in its own words (textFacts.ts). Summer stays are never published. */
export type RentalTerm = "anual" | "invernal";

/**
 * Where an advert's gastos comunes came from when they are NOT the portal's own field:
 * `description` = read from the advert's own words (textFacts.ts, `RENTALS_GC_FROM_TEXT=1`), and
 * labelled that way on the page. Absent = the portal stated them (or nobody did).
 */
export type RentalCommonExpensesSource = "description";

export interface RentalPublicPoint {
  latitude: number;
  longitude: number;
}

/** Original, per-advert facts. Never reconstructed from the merged property's attributes. */
export interface RentalOfferIdentity {
  version: 1;
  /** Explicit publisher city/town; never reconstructed from barrio or coordinates. */
  locality?: string;
  /** Publisher explicitly marks its street address as hidden/approximate. */
  addressHidden?: true;
  /** See `RawRental.publicPoint`. Where the home is shown, never evidence of which unit it is. */
  publicPoint?: RentalPublicPoint;
  /** Sanitized original publisher text; contradiction evidence only, never proof of a match. */
  description?: string;
  propertyType: RentalPropertyType;
  department: string;
  neighborhood: string;
  address: string;
  street: string;
  streetNumber: string;
  latitude: number | null;
  longitude: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  area: number | null;
}

/** Original factual detail from one advert, never a blend of several publishers. */
export interface RentalOfferDetails {
  /** Plain excerpt of the original description, with contact details removed. */
  description: string;
  /** Published property images; no rendered floorplan or generated picture is invented. */
  images: string[];
  /** Only distinctly labelled source fields; an unspecified area does not become built/total. */
  builtArea: number | null;
  totalArea: number | null;
  landArea: number | null;
  terraceArea: number | null;
  /** Published structured facility labels; no AI-enriched attributes. */
  amenities: string[];
  /** Original dedicated guarantee field; empty means the publisher did not provide it. */
  guaranteeText: string;
}

/** One published advert. Several of these can point at the same physical property. */
export interface RentalOffer extends RentalAdvertiserFields {
  /** Absent for legacy or sources that only expose summary cards. */
  details?: RentalOfferDetails;
  /** Absent on legacy records; absence cannot be used as evidence that two units match. */
  identity?: RentalOfferIdentity;
  /** Explicit count only; null means the publisher does not state it. */
  parkingSpaces: number | null;
  /**
   * true/false = the advert says furnished / unfurnished (a portal field or its own words,
   * textFacts.ts); null = it says neither, or contradicts itself. Absence is never "unfurnished".
   */
  furnished: boolean | null;
  /** The portal's own structured "furnished" (InfoCasas); kept apart so re-reading the text is idempotent. */
  furnishedPortal?: boolean;
  /** Contract periods the advert offers in its own words; empty = not stated (textFacts.ts). */
  terms?: RentalTerm[];
  /** What else its text says: services included, for students, a one-year contract (classes/advertfacts). Absent = nothing. */
  advert?: RentalAdvertFacts;
  source: RentalSource;
  /** `<source>:<id>` — stable across runs, the upsert key inside a property. */
  listingId: string;
  url: string;
  title: string;
  price: number;
  currency: RentalCurrency;
  /** Published as UYU, read as USD against the zone's market (currency.ts). Absent = as published. */
  currencyInferred?: true;
  /** Under half its zone's cheapest tenth: probably a per-night or per-stay price (currency.ts). */
  stayPriceSuspect?: true;
  /** Rent expressed in pesos with the run's USD rate, so two portals can be compared. */
  priceUyu: number;
  /** Gastos comunes when the portal states them; `null` means "not published", never zero. */
  commonExpenses: number | null;
  commonExpensesCurrency: RentalCurrency | null;
  /** Set only when `commonExpenses` was read from the advert's description; a portal figure has none. */
  commonExpensesSource?: RentalCommonExpensesSource;
  sellerName: string;
  sellerType: RentalSellerType;
  image: string | null;
  /** ISO date (YYYY-MM-DD) the portal says the advert was published, when it says so. */
  publishedAt: string | null;
  /**
   * Does the advert SAY pets are allowed?
   *
   * `true` only when the portal publishes it as STRUCTURED data: InfoCasas facility 222, or
   * MercadoLibre's IS_SUITABLE_FOR_PETS search filter. `null` is "the advert does not say", which
   * is most of them.
   *
   * The type is `true | null` and NOT `boolean | null` ON PURPOSE: no source publishes the
   * negative, so a `false` cannot be derived from any measurement.
   *   * InfoCasas: 44 distinct facilities observed over 210 adverts (2026-09-04) and none is a
   *     negative — the neighbour of 222 is 225 "Se aceptan grupos de jóvenes". And
   *     `facilitiesNotApply` does NOT negate it: it is an advert-level boolean, and 12 adverts
   *     carry it `true` AND carry facility 222.
   *   * MercadoLibre: the filter has ONE value (242085 = "Admite mascotas"). There is no opposite
   *     bucket.
   *   * Facebook: publishes no such field at all.
   * Leaving `false` out of the type turns writing it into a compile error instead of an invented
   * figure. The opposite of `true` here is "we do not know", and it has to be shown that way.
   */
  petsAllowed: true | null;
  /**
   * Tipos de garantía de alquiler que el aviso dice aceptar.
   *
   * Lista VACÍA = el aviso no lo dice, que es la mitad de ellos. NUNCA significa "no acepta
   * ninguna": ningún portal publica la negativa. Ver `guarantees.ts` para de dónde sale y por qué
   * se ancla en el sustantivo.
   */
  guarantees: RentalGuarantee[];
  firstSeen: string;
  lastSeen: string;
}

/** A physical property, as far as we can tell. One row on the site. */
export interface RentalProperty {
  parkingSpaces: number | null;
  furnished: boolean | null;
  /** Every contract period any of its adverts offers; empty or absent (legacy rows) = none stated. */
  terms?: RentalTerm[];
  /** Deterministic id derived from the dedupe key — stable while the property stays published. */
  key: string;
  title: string;
  propertyType: RentalPropertyType;
  department: string;
  neighborhood: string;
  /** Street + number as published, normalised for display (never invented). */
  address: string;
  /** The normalised key the dedupe actually joined on — kept for debugging a bad merge. */
  addressKey: string;
  latitude: number | null;
  longitude: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  /** Built area in m². */
  area: number | null;
  /**
   * Does the advert SAY pets are allowed?
   *
   * `true` only when the portal publishes it as STRUCTURED data: InfoCasas facility 222, or
   * MercadoLibre's IS_SUITABLE_FOR_PETS search filter. `null` is "the advert does not say", which
   * is most of them.
   *
   * The type is `true | null` and NOT `boolean | null` ON PURPOSE: no source publishes the
   * negative, so a `false` cannot be derived from any measurement.
   *   * InfoCasas: 44 distinct facilities observed over 210 adverts (2026-09-04) and none is a
   *     negative — the neighbour of 222 is 225 "Se aceptan grupos de jóvenes". And
   *     `facilitiesNotApply` does NOT negate it: it is an advert-level boolean, and 12 adverts
   *     carry it `true` AND carry facility 222.
   *   * MercadoLibre: the filter has ONE value (242085 = "Admite mascotas"). There is no opposite
   *     bucket.
   *   * Facebook: publishes no such field at all.
   * Leaving `false` out of the type turns writing it into a compile error instead of an invented
   * figure. The opposite of `true` here is "we do not know", and it has to be shown that way.
   */
  petsAllowed: true | null;
  /**
   * Tipos de garantía de alquiler que el aviso dice aceptar.
   *
   * Lista VACÍA = el aviso no lo dice, que es la mitad de ellos. NUNCA significa "no acepta
   * ninguna": ningún portal publica la negativa. Ver `guarantees.ts` para de dónde sale y por qué
   * se ancla en el sustantivo.
   */
  guarantees: RentalGuarantee[];
  /** Cheapest offer, in pesos — what the list sorts and filters by. */
  priceUyu: number;
  /** The same price in the currency the cheapest offer was published in. */
  price: number;
  currency: RentalCurrency;
  offers: RentalOffer[];
  /** How many DIFFERENT portals publish it. `>1` is the dedupe payoff the page shows. */
  sources: RentalSource[];
  /**
   * The date "más recientes" sorts by: the portal's own publication date when any advert states
   * one, else the day we first saw it. Stored rather than computed at read time because sorting
   * tens of thousands of rows by a derived value is the one thing Mongo cannot index.
   */
  freshAt: string;
  firstSeen: string;
  lastSeen: string;
}

/**
 * One advert as a harvester read it, before anything is merged. Flat on purpose: the dedupe needs
 * the location parts beside the price, and a nested shape would only be unwrapped again.
 */
export interface RawRental extends RentalAdvertiserFields {
  /** Explicit publisher city/town, when supplied separately from department and barrio. */
  locality?: string;
  /** Publisher explicitly hides its street; it cannot establish an exact-address match. */
  addressHidden?: true;
  /**
   * The point the portal itself draws on the public map of an advert whose street is hidden
   * (InfoCasas; checked on its page, 2026-12-28). It places the home; `latitude`/`longitude` stay
   * empty, so it neither joins nor separates adverts.
   */
  publicPoint?: RentalPublicPoint;
  /** Original description, sanitized and bounded, for contradictory identity evidence. */
  description?: string;
  details?: RentalOfferDetails;
  parkingSpaces: number | null;
  furnished: boolean | null;
  /** The portal's structured "furnished" (InfoCasas' facility), before the text is read. */
  furnishedPortal?: boolean;
  terms?: RentalTerm[];
  advert?: RentalAdvertFacts;
  source: RentalSource;
  listingId: string;
  url: string;
  title: string;
  price: number;
  currency: RentalCurrency;
  /** The portal said UYU; the zone's market says dollars (see currency.ts). Never set by a parser. */
  currencyInferred?: true;
  /** Under half its zone's cheapest tenth: probably a per-night or per-stay price (currency.ts). */
  stayPriceSuspect?: true;
  commonExpenses: number | null;
  commonExpensesCurrency: RentalCurrency | null;
  /** Set only when `commonExpenses` was read from the advert's description (textFacts.ts). */
  commonExpensesSource?: RentalCommonExpensesSource;
  sellerName: string;
  sellerType: RentalSellerType;
  image: string | null;
  publishedAt: string | null;
  propertyType: RentalPropertyType;
  department: string;
  neighborhood: string;
  address: string;
  street: string;
  streetNumber: string;
  latitude: number | null;
  longitude: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  area: number | null;
  /**
   * Does the advert SAY pets are allowed?
   *
   * `true` only when the portal publishes it as STRUCTURED data: InfoCasas facility 222, or
   * MercadoLibre's IS_SUITABLE_FOR_PETS search filter. `null` is "the advert does not say", which
   * is most of them.
   *
   * The type is `true | null` and NOT `boolean | null` ON PURPOSE: no source publishes the
   * negative, so a `false` cannot be derived from any measurement.
   *   * InfoCasas: 44 distinct facilities observed over 210 adverts (2026-09-04) and none is a
   *     negative — the neighbour of 222 is 225 "Se aceptan grupos de jóvenes". And
   *     `facilitiesNotApply` does NOT negate it: it is an advert-level boolean, and 12 adverts
   *     carry it `true` AND carry facility 222.
   *   * MercadoLibre: the filter has ONE value (242085 = "Admite mascotas"). There is no opposite
   *     bucket.
   *   * Facebook: publishes no such field at all.
   * Leaving `false` out of the type turns writing it into a compile error instead of an invented
   * figure. The opposite of `true` here is "we do not know", and it has to be shown that way.
   */
  petsAllowed: true | null;
  /**
   * Tipos de garantía de alquiler que el aviso dice aceptar.
   *
   * Lista VACÍA = el aviso no lo dice, que es la mitad de ellos. NUNCA significa "no acepta
   * ninguna": ningún portal publica la negativa. Ver `guarantees.ts` para de dónde sale y por qué
   * se ancla en el sustantivo.
   */
  guarantees: RentalGuarantee[];
}

/** Per-source outcome of one run, published so the page can admit a portal is missing. */
export interface RentalSourceRun {
  key: RentalSource;
  ok: boolean;
  /** Finished the source's entire search; partial runs cannot prove an unseen advert expired. */
  complete?: boolean;
  /** An external directory without an authorized automated integration, not a transient outage. */
  access?: "external_only";
  listings: number;
  note: string;
  /** The last run in which this source came back ok, carried across failing runs. */
  lastOkAt?: string;
  /** The first run of the current failing streak; absent while the source is ok. */
  failingSince?: string;
  /**
   * Adverts this source brought in each of the last saved FULL runs, oldest first and this run last
   * (at most RENTAL_SOURCE_HISTORY). Only in the summary kept under `RENTAL_FULL_META_KEY`: it is the
   * yardstick of `rentalSourceDrops`, which must not move with a single run. Never in the public
   * summary (`saveRentalMeta` drops it there).
   */
  recent?: number[];
}

/** One document: what the last run did. Mirrors ChairCatalogMeta. */
export interface RentalMeta {
  key: string;
  generatedAt: string;
  /** Requested scope, not proof of completeness; consult each source's `complete` flag. */
  mode: "full" | "fast";
  durationMs: number;
  usdUyu: number;
  properties: number;
  offers: number;
  /** Properties published by more than one portal — the headline dedupe number. */
  merged: number;
  sources: RentalSourceRun[];
}

export const RENTAL_META_KEY = "uy-rentals";
/** Retain the daily sweep when the next hourly update replaces the public run summary. */
export const RENTAL_FULL_META_KEY = "uy-rentals-last-full";
