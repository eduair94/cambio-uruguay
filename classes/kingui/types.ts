import type { OfficialCache } from "./official/collect";
import type { OfficialListing } from "./official/types";
import type { DroppedPoint, OfficialExclusion, OfficialVerificationStats } from "./official/verify";

export interface KinguiOffer {
  sourceId?: string | null;
  bankId: string;
  sourceBank: string;
  percentage: number | null;
  extra: string | null;
  cardLabel: string;
  text: string;
  days?: string[];
  startsAt?: string | null;
  branchScope?: string | null;
  termsUrl: string | null;
  endsAt: string | null;
  conditions: string[];
  levels?: unknown[];
  history?: unknown[];
  bankosOffer?: boolean;
}

export interface KinguiPoint {
  address: string | null;
  longitude: number;
  latitude: number;
  rating?: number | null;
  reviewCount?: number | null;
  mapsUrl?: string | null;
  hours?: string | null;
  /** El local no viene de Tengui: lo publica el emisor con su punto en su página oficial. */
  official?: { bankId: string; url: string };
}

export interface KinguiProduct {
  id: string;
  bankId: string;
  name: string;
  network: string | null;
  level: string | null;
  kind: string | null;
  program?: string | null;
}

export interface KinguiBrand {
  id: string;
  nativeId?: string | null;
  name: string;
  description?: string | null;
  category: string;
  subcategory: string | null;
  subcategories?: string[];
  logoUrl: string | null;
  rating: number | null;
  reviewCount: number | null;
  priceLevel: number | null;
  address: string | null;
  location: { type: "Point"; coordinates: [number, number] } | null;
  points: KinguiPoint[];
  mapsUrl: string | null;
  googleMapsUrl: string | null;
  website: string | null;
  instagram: string | null;
  locationCount: number | null;
  needsReview: boolean;
  firstSeenAt: string | null;
  offers: KinguiOffer[];
  sources: Array<"compact" | "worker" | "native">;
  raw?: unknown;
  bankosBrandId?: string | null;
  bankosLocationIds?: string[];
  /** Lo que dice la ficha OFICIAL de cada emisor que se pudo leer (classes/kingui/official/). */
  officialListings?: OfficialListing[];
  /** Locales de la fuente que todas las páginas oficiales contradicen: fuera del mapa, para auditar. */
  droppedPoints?: DroppedPoint[];
  /** Por emisor, los locales (de Tengui o de Bankos) donde su página dice que NO vale. */
  officialExclusions?: OfficialExclusion[];
}

export interface KinguiCatalog {
  generatedAt: string | null;
  brands: KinguiBrand[];
  products: KinguiProduct[];
  foreignProducts: unknown;
  endedOffers: unknown[];
}

export interface KinguiCrossStats {
  totalBrands: number;
  matchedBrands: number;
  newBrands: number;
  totalOffers: number;
  matchedOffers: number;
  newOffers: number;
  matchedLocations: number;
  byBank: Record<string, { matched: number; new: number }>;
  byCategory: Record<string, { matched: number; new: number }>;
}

export interface KinguiCrossResult extends KinguiCatalog {
  brands: KinguiBrand[];
  stats: KinguiCrossStats;
}

/** `ETag` de los dos archivos de Tengui: con eso se sabe si publicó algo sin bajarlos. */
export interface KinguiEtags {
  compact: string;
  native: string;
}

export interface KinguiSnapshot {
  key: "latest";
  generatedAt: string;
  sourceGeneratedAt: string | null;
  stats: KinguiCrossStats;
  /** El contraste con las fichas oficiales de esta corrida (ausente si no se hizo). */
  verification?: OfficialVerificationStats;
  /** Lo resuelto de las páginas oficiales, para no volver a pedirlo mañana (sync_kingui.ts). */
  officialCache?: OfficialCache;
  /** De los archivos con que se armó este snapshot. */
  etags?: KinguiEtags;
  /** Última vez que se miró si había algo nuevo, lo hubiera o no (classes/discountsync/). */
  checkedAt?: string;
  data: KinguiCrossResult;
}
