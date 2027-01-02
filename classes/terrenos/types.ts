import type { AdvertFacts } from "../advertfacts/types";
import type { RentalAdvertiserFields, RentalSellerType } from "../rentals/types";

/** What the land is sold as. "terreno" covers lots and plots ("lote", "solar"). */
export type LandKind = "terreno" | "chacra" | "campo";

export interface LandArea {
  m2: number;
  /**
   * confirmed: the portal's field and the advert's text agree. declared: only the field.
   * text: only the text. conflict: the text names other surfaces and none matches.
   */
  check: "confirmed" | "declared" | "text" | "conflict";
}

export interface LandPrice {
  /** The whole land in dollars, for filters, order and comparison. */
  usd: number;
  /** What the advert publishes: the whole land's price or, with `per_hectare`, one hectare's. */
  amount: number;
  currency: "USD" | "UYU";
  /** per_hectare: `amount` is one hectare's price and `usd` its product by the surface. */
  basis: "total" | "per_hectare";
  /** "Lotes desde US$ …": the cheapest of several. */
  from: boolean;
}

/** Why a published amount is not the land's price. */
export type LandPriceRefusal = "placeholder" | "per_unit" | "down_payment" | "currency";

/** Distance to the beach the advert itself gives: on it, or up to that many metres. */
export type LandSeaBand = "front" | "200" | "500" | "1000";

export type LandCondition = "possession" | "rights" | "floodable" | "presale";

/** `null` = the advert does not say. For a service, `false` = the advert says it is missing. */
export interface LandFacts {
  frontM: number | null;
  depthM: number | null;
  corner: true | null;
  water: boolean | null;
  well: true | null;
  power: boolean | null;
  sewer: boolean | null;
  paved: true | null;
  fenced: true | null;
  gated: true | null;
  category: "urbano" | "suburbano" | "rural" | null;
  /** Share of the land that can be built on, as the advert states it. */
  fos: number | null;
  fot: number | null;
  heightM: number | null;
  floors: number | null;
  sea: LandSeaBand | null;
  seaView: true | null;
  financing: true | null;
  swap: true | null;
  subdividable: true | null;
  coneat: number | null;
}

export type LandSource = "infocasas" | "casasweb";
export interface LandGeo {
  lat: number;
  lng: number;
  /** The advert marks a zone around this point and not the point itself: the portal draws a circle there. */
  around?: true;
}

/** What a portal's own form says, kept apart from what the text says. `null` = the field is empty. */
export interface LandPortalFacts {
  financing: true | null;
  swap: true | null;
  seaView: true | null;
  sea: LandSeaBand | null;
  frontM: number | null;
  heightM: number | null;
}

/**
 * PRIVATE: one advert as its portal publishes it. Surface, price and facts are NOT resolved here, so
 * a better reader applies to every stored advert without asking the portal again.
 */
export interface LandReading {
  /** `infocasas:194549623`, `casasweb:CW258856`. */
  id: string;
  source: LandSource;
  /** The list of the portal it was read in: `terrenos/maldonado`, `campos`. */
  stream: string;
  url: string;
  title: string;
  description: string;
  /** The portal's section: a lot, or rural land ("Chacra o Campo", "Chacra", "Campo"). */
  rural: boolean;
  amount: number;
  currency: "USD" | "UYU";
  /** The portal's surface field, in the unit nobody states (see area.ts). */
  declared: number | null;
  /** Built surface the advert declares: there is a house, a shed or a ruin on the land. */
  builtM2: number | null;
  portal: LandPortalFacts;
  department: string;
  /** The most precise place the portal names; "" when it names none. */
  place: string;
  /** The place that contains it ("Golf" is inside "Punta del Este"); "" when there is none. */
  area: string;
  /** Only when the advert itself shows its address. */
  address: string;
  geo: LandGeo | null;
  images: string[];
  /** The advert's video on YouTube. Absent = it has none, or it was read before this field existed. */
  videoId?: string;
  sellerName: string;
  /** The portal's own identity of who publishes, for independence between comparables. */
  sellerKey: string;
  advertiser: RentalAdvertiserFields & { sellerType: RentalSellerType };
  publishedAt: string | null;
  lastSeen: string;
  /** Casasweb's card gives no description: only its own page does. Absent = card alone, not published. */
  detailReadAt?: string;
  /** Last time that page answered and did not say what this reader needs. */
  detailTriedAt?: string;
}

/**
 * One list of one portal, read once. It is stored as soon as it is read, so a run that is cut keeps
 * everything before the cut and the next one starts with what is missing.
 */
export interface LandPart {
  source: LandSource;
  stream: string;
  readAt: string;
  listings: LandReading[];
  /** Adverts the portal itself shows as sold, paused or withdrawn. */
  withdrawn: string[];
  /** Adverts the portal says this list has, and how many went by, publishable or not. */
  total: number;
  seen: number;
  /** Read to its end: only then an advert that did not appear counts as missing. */
  whole: boolean;
  pages: number;
  failed: number;
  /** Adverts that wait for their own page to be read before they can be published. */
  pending: number;
  /** Why it was cut or what it could not read; "" when nothing went wrong. */
  note: string;
}

export interface LandReadOptions {
  /** Lists to read to their end, in this order. Of the rest, only the newest adverts. */
  whole: readonly string[];
  /** Reads the newest adverts of the lists that are not in `whole`. */
  newest: boolean;
  maxDurationMs?: number;
  now?: () => Date;
  fetchPage?: (url: string) => Promise<string | null>;
}

export interface LandPricePoint {
  /** YYYY-MM-DD on which that price was first read. */
  day: string;
  usd: number;
}

/** The asking price of this land against similar land on sale. Never a valuation. */
export interface LandComparison {
  /** Similar adverts used, one per plot, and how many different sellers publish them. */
  n: number;
  sellers: number;
  /** US$ per m² those adverts ask, adjusted to this land's size: quartiles and median. */
  p25: number;
  median: number;
  p75: number;
  /** What the median means for the whole land, in dollars. */
  expectedUsd: number;
  /** How far below (+) or above (−) that figure this advert asks, in percent. */
  gapPct: number;
  /** p75/p25 − 1. The similar adverts agree with each other when it is small. */
  spread: number;
  /** Smallest and largest surface among them. */
  minM2: number;
  maxM2: number;
  /** Places they come from, the most frequent first. */
  places: string[];
  /** Keys of the closest ones, so the reader can open them. */
  keys: string[];
}

/** What building a small house to rent would look like here, from adverts of the same place. */
export interface LandRentCase {
  bedrooms: number;
  /** Median asking price and built surface of the finished houses of the place. */
  houseUsd: number;
  houseM2: number;
  houses: number;
  /**
   * What is left per built m² after paying the land, up to the price of the finished house: build for
   * less and it comes out cheaper than buying one. No construction cost is assumed here.
   */
  roomUsdM2: number;
  annual: { rentUsd: number; q25Usd: number; q75Usd: number; n: number; summerMarket: boolean } | null;
  january: { usd: number; q25Usd: number; q75Usd: number; n: number } | null;
  /** Place the figures belong to: the land's own or the one that contains it. */
  place: string;
}

/** Dated facts about the place. None of them says what a price will do. */
export interface LandGrowth {
  /** Census locality the figures belong to, and whether it is the advert's own place or the one around it. */
  place: string;
  own: boolean;
  dwellings2011: number | null;
  dwellings2023: number | null;
  dwellingsPct: number | null;
  /** Share of the housing surface registered in the cadastre that was built since 2015. */
  builtSince2015Pct: number | null;
  /** Share of the plots with nothing built, and the median size of those. */
  emptyPct: number | null;
  emptyMedianM2: number | null;
}

export type LandSoilCategory = "urbano" | "suburbano" | "rural";
/** Severity of DINAGUA's flood area: once in 5–50, 100 or 500 years, or from the sea. */
export type LandFlood = "alta" | "media" | "baja" | "costera";
/** What two official maps say of the point the advert publishes. */
export interface LandSoil {
  /** `null`: no approved plan covers the point, or two of them disagree. */
  category: LandSoilCategory | null;
  instrument: string;
  /** `null`: outside every mapped flood area, which is not the same as dry. */
  flood: LandFlood | null;
  readAt: string;
}

export type LandReason = "price" | "rent" | "growth";
export interface LandOpportunity {
  /** `solid`: the comparison is tight and the surface confirmed. `exploratory`: worth a look. */
  level: "solid" | "exploratory";
  reasons: LandReason[];
}

/** PUBLIC: one advert of the directory, built field by field. */
export interface LandRow {
  key: string;
  source: LandSource;
  url: string;
  title: string;
  description: string;
  image: string | null;
  images: string[];
  /** Its video on YouTube. */
  videoId: string | null;
  kind: LandKind;
  price: LandPrice;
  area: LandArea | null;
  usdM2: number | null;
  /** The advert says something is built on the land. */
  building: true | null;
  builtM2: number | null;
  department: string;
  place: string;
  /** The place that contains `place`. */
  within: string;
  /** `maldonado/la-barra`; null when the advert names no place. */
  zone: string | null;
  /** Its own zone and the one that contains it: looking for "Punta del Este" finds "Golf" too. */
  zones: string[];
  /** Another place of the department the title names, when it is neither this one nor next to it. */
  titlePlace: string | null;
  address: string;
  /** `shared`: several adverts publish the same point, so it marks a zone and not a plot. */
  geo: (LandGeo & { precision: "approximate" | "shared" }) | null;
  sellerName: string;
  sellerType: RentalSellerType;
  agency?: RentalAdvertiserFields["agency"];
  ownerDirect?: RentalAdvertiserFields["ownerDirect"];
  facts: LandFacts;
  /** How the seller's text says it is paid (classes/advertfacts). */
  advert: AdvertFacts | null;
  conditions: LandCondition[];
  publishedAt: string | null;
  firstSeen: string;
  /** Day the advert is dated by: when the portal published it, else when we first saw it. */
  freshAt: string;
  lastSeen: string;
  history: LandPricePoint[];
  cut: { fromUsd: number; day: string; pct: number } | null;
  /** Other adverts of what looks like the same land: same place, surface and price. */
  twins: string[];
  /** One of its twins is the one the opportunities list shows. */
  repeated: true | null;
  soil: LandSoil | null;
  compare: LandComparison | null;
  rent: LandRentCase | null;
  growth: LandGrowth | null;
  opportunity: LandOpportunity | null;
  /** Default order of the directory: opportunities first, then how much below similar land it asks. */
  rank: number;
}
