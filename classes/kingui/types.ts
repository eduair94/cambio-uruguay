import type { OfficialListing } from "./official/clubelpais";
import type { DroppedPoint, OfficialVerificationStats } from "./official/verify";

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
  /** Locales de la fuente que la ficha oficial contradice: fuera del mapa, guardados para auditar. */
  droppedPoints?: DroppedPoint[];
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

export interface KinguiSnapshot {
  key: "latest";
  generatedAt: string;
  sourceGeneratedAt: string | null;
  stats: KinguiCrossStats;
  /** El contraste con las fichas oficiales de esta corrida (ausente si no se hizo). */
  verification?: OfficialVerificationStats;
  data: KinguiCrossResult;
}
