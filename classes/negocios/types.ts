// Lo que guarda y lo que publica el directorio de negocios. `NegocioEntry` y `NegociosSnapshot` son el
// contrato con el app (espejo en app/utils/negocios.ts).
import type { SweepState } from "./sweep";

export interface GeoPoint {
  lat: number;
  lng: number;
}

/** Cuándo abre, resumido de su ficha de Google. El horario completo se pide en vivo. */
export interface NegocioHours {
  open24: boolean;
  saturday: boolean;
  sunday: boolean;
  /** Cierra a las 22 o más tarde algún día de semana. */
  late: boolean;
  readAt: string;
}

/**
 * `precio`: el normal. `desde`: el mínimo. `parte`: por etapa, por maxilar o por sesión, no el trabajo entero.
 * `promo`: por tiempo limitado o con condición. `mensual`: cuota o plan. Sólo los dos primeros se comparan.
 */
export type PriceKind = "precio" | "desde" | "parte" | "promo" | "mensual";

/** Un precio que el negocio publica en su propio sitio, con la frase que lo dice. */
export interface NegocioPrice {
  /** Clave de `Rubro.services`. */
  service: string;
  label: string;
  amount: number;
  currency: "UYU" | "USD";
  kind: PriceKind;
  quote: string;
  url: string;
}

export interface NegocioService {
  key: string;
  /** `nombre`: lo dice su nombre en Google Maps. `sitio`: lo dice su sitio web, con esa frase. */
  from: "nombre" | "sitio";
  quote: string | null;
}

/** Una ficha publicada. */
export interface NegocioEntry {
  placeId: string;
  /** Único en su rubro; no cambia una vez dado. */
  slug: string;
  name: string;
  address: string | null;
  /** Ciudad o localidad. */
  locality: string | null;
  department: string;
  /** Barrio del INE, sólo en Montevideo. */
  barrio: string | null;
  lat: number;
  lng: number;
  rating: number | null;
  reviews: number;
  closedForNow: boolean;
  website: string | null;
  instagram: string | null;
  facebook: string | null;
  hours: NegocioHours | null;
  services: NegocioService[];
  prices: NegocioPrice[];
  /** Día en que se leyó su sitio web; null si no tiene o no se pudo leer. */
  siteReadAt: string | null;
  /** Día en que Google Maps lo mostró por última vez. */
  seenAt: string;
}

/** Un documento por rubro (`businessdirectories`). */
export interface NegociosSnapshot {
  key: string;
  generatedAt: string;
  /** Día del último barrido completo. */
  sweptAt: string;
  entries: NegocioEntry[];
}

/** Lo que Claude leyó de un sitio, tal como contestó: un filtro mejor se vuelve a aplicar sin pagar otra vez. */
export interface SiteReading {
  /** sha256 de la versión del pedido + el texto de las páginas. */
  hash: string;
  readAt: string;
  model: string;
  raw: unknown;
}

/** Lo que se sabe de un negocio (`businessplaces`, privada, una por rubro y negocio). */
export interface BusinessPlace {
  rubro: string;
  placeId: string;
  slug: string;
  name: string;
  address: string | null;
  locality: string | null;
  department: string;
  barrio: string | null;
  lat: number;
  lng: number;
  rating: number | null;
  reviews: number;
  status: "abierto" | "cerrado-por-ahora" | "cerrado";
  firstSeen: string;
  seenAt: string;
  /** Sitio, horario y estado de su ficha: un pedido de Place Details cada varios meses. */
  details: { readAt: string; website: string | null; hours: NegocioHours | null } | null;
  site: {
    readAt: string;
    /** Páginas leídas, con su texto, para volver a revisar una cita. */
    pages: { url: string; text: string }[];
    instagram: string | null;
    facebook: string | null;
  } | null;
  /** Lecturas fallidas seguidas de su sitio y desde cuándo se puede reintentar. */
  siteRetry: { tries: number; after: string } | null;
  reading: SiteReading | null;
}

/** El estado del trabajo (`businessmetas`, un documento). */
export interface BusinessMeta {
  key: string;
  /** Pedidos a Google por mes calendario: `{ "2026-12": { nearby: 314, details: 40 } }`. */
  calls: Record<string, { nearby: number; details: number }>;
  /** Lecturas de Claude por día. */
  readings: Record<string, number>;
  rubros: Record<string, { sweptAt: string | null; startedAt: string | null; state: SweepState | null; plan: SweepState["leaves"]; found: number }>;
}
