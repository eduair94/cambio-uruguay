import type { Agency } from "./agencies";
import type { EstimatorHome, EstimatorModel } from "./estimator";
import type { TimeCheck, TimeEstimate } from "./time";
import type { PanelZone } from "./zones";

/** One advert of a flat or a house, with what the owners' panel says about it. */
export interface PanelRow {
  /** `rent:infocasas:123`, `sale:infocasas:123`. */
  id: string;
  operation: "rent" | "sale";
  source: string;
  listingId: string;
  /** The key of its page on this site. */
  page: string;
  url: string;
  title: string;
  department: string;
  neighborhood: string;
  /** `rent|montevideo|pocitos`: what the panel filters by. */
  zone: string;
  propertyType: string;
  bedrooms: number | null;
  areaM2: number | null;
  price: { amount: number; currency: "USD" | "UYU" };
  /** Its portal says pesos and the amount says dollars: whoever publishes it has to correct it. */
  currencyInferred?: true;
  priceUsd: number;
  /** What homes like it ask. Null when it cannot be compared: off-plan, by season, or too few alike. */
  estimate: { usd: number; lowUsd: number; highUsd: number; n: number; gapPct: number } | null;
  /** Only rentals: sales have no record of departures long enough yet. */
  time: TimeEstimate | null;
  /** Day it was published, or the first we saw it. The page counts the weeks. */
  since: string | null;
  /** Times its price changed since we follow it, how far it is from the first one, how much the last
   *  change was, and its day. */
  changes: number;
  changedPct: number | null;
  lastPct: number | null;
  changedOn: string | null;
  /** Half of the homes on offer in its zone, of its type, have been published for longer. */
  zoneAgeDays: number | null;
  /** Its home has been on offer for much longer than that (`LATE_TIMES`). */
  late: boolean;
  agencyId: string | null;
  /** `matched`: deduced from the same advert on another portal, and labelled so. */
  agencyBasis: "named" | "matched" | null;
  /** The same advert on other portals. */
  copies: string[];
  /** Its home, the same on all its adverts (homes.ts), and where that home is published. */
  home: string;
  portals: string[];
  /** Of the home, on whichever of its adverts: the day it came out, and its last change of price. */
  homeSince: string | null;
  homeLastPct: number | null;
  homeChangedOn: string | null;
  /** The one advert that stands for the home among the ones of its agency. */
  lead: boolean;
}

export interface PanelAccuracy {
  n: number;
  medianErrorPct: number | null;
  within20Pct: number | null;
  rangeHoldsPct: number | null;
}

export interface PanelMeta {
  key: "uy";
  version: 1;
  generatedAt: string;
  usdUyu: number;
  rows: Record<"rent" | "sale", { total: number; estimated: number; timed: number; withAgency: number }>;
  /** Estimates of adverts whose price is known, with their own agency hidden. */
  accuracy: Record<"rent" | "sale", PanelAccuracy>;
  /** Rental departures the weeks were learned from: they only grow. */
  departures: number;
  timeCheck: TimeCheck;
  agencies: number;
}

export interface PanelResult {
  rows: PanelRow[];
  agencies: Agency[];
  zones: PanelZone[];
  meta: PanelMeta;
  estimator: { homes: EstimatorHome[]; model: EstimatorModel };
}
