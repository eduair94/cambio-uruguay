// The adverts that stopped being on offer, one shape for every directory (`/avisos-vendidos-uruguay`).

export const CLOSED_RUBROS = ["computadoras", "alquileres", "viviendas", "autos", "motos", "equipar", "movilidad", "cortadoras", "repuestos"] as const;
export type ClosedRubro = (typeof CLOSED_RUBROS)[number];

/**
 * What is known about why an advert is not on offer, never more than that:
 * `sold` / `reserved` / `paused`: its own portal says so (for a rental, `sold` is «alquilado»).
 * `removed`: Facebook answers that it is no longer available. Sold, deleted or expired: it does not say.
 * `unlisted`: its portal stopped publishing it. The same doubt, from a portal that says nothing.
 */
export const CLOSED_STATES = ["sold", "reserved", "paused", "removed", "unlisted"] as const;
export type ClosedState = (typeof CLOSED_STATES)[number];
export const CERTAIN_STATES: readonly ClosedState[] = ["sold", "reserved", "paused"];

/** Facts a card can show, each only when the advert stated it. */
export interface ClosedFacts {
  year?: number;
  km?: number;
  bedrooms?: number;
  area?: number;
  propertyType?: string;
}

export interface ClosedListing {
  /** Unique across directories: `fb:<item>` or the row's own key. */
  id: string;
  /** Which half of the job owns the row: each one only replaces and prunes its own. */
  part: "facebook" | "portales";
  rubro: ClosedRubro;
  state: ClosedState;
  /** 1 when the advert's own portal says why (sold, reserved, paused); 0 when we only know it left. */
  certain: 0 | 1;
  /** ISO instant, or day, we first saw it that way. For `unlisted`, the last day it was published. */
  since: string;
  title: string;
  /** What it asked the last time we read it. Never what it sold for. */
  price: number | null;
  currency: "UYU" | "USD" | null;
  image: string | null;
  url: string | null;
  place: string;
  source: string;
  facts: ClosedFacts;
  firstSeen: string;
  lastSeen: string;
  /** Lower-case title and place without accents, for the search box. */
  words: string;
}
