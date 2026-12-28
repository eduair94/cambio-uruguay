// Lo que guarda y lo que publica el directorio de negocios. `NegocioEntry` y `NegociosSnapshot` son el
// contrato con el app (espejo en app/utils/negocios.ts).
import type { WaProfile } from "../wacheck/profile";
import type { WaStatus } from "../wacheck/verdict";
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

/** Cuántas de las opiniones leídas hablan bien o mal de un tema (`OPINION_TOPICS`). */
export interface OpinionTopic {
  key: string;
  good: number;
  bad: number;
}
/** De qué hablan sus opiniones de Google Maps, sin ningún texto. */
export interface PlaceOpinions {
  readAt: string;
  /** Cuántas opiniones escritas se leyeron: a lo sumo cinco, las que Google elige. */
  read: number;
  topics: OpinionTopic[];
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
  /** Tiene una foto que subió el propio negocio: la sirve el app, que se la pide a Google. */
  photo?: true;
  /** Se le puede escribir por WhatsApp: al número de Google Maps o al que publica en su sitio. */
  whatsapp?: true;
  hours: NegocioHours | null;
  services: NegocioService[];
  prices: NegocioPrice[];
  opinions: PlaceOpinions | null;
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

/** Páginas leídas, con su texto, para volver a revisar una cita. */
export type SitePages = { url: string; text: string }[];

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
  /** `ajeno`: Google lo sigue mostrando, pero ya no es de este rubro o es la misma ficha con otro id. */
  status: "abierto" | "cerrado-por-ahora" | "cerrado" | "ajeno";
  firstSeen: string;
  /** Día en que Google lo mostró, en un barrido o al preguntar por él. */
  seenAt: string;
  /** Día en que empezó el último barrido que lo trajo. */
  sweep: string;
  /**
   * Sitio, horario y estado de su ficha: un pedido de Place Details cada varios meses. `photo`: la referencia de
   * Google a una foto que subió el negocio, null si no tiene. Sin el campo, hay que volver a leer la ficha: es de
   * antes de que se guardara, o Google ya no la reconoce y el app la borró.
   */
  details: { readAt: string; website: string | null; hours: NegocioHours | null; photo?: string | null } | null;
  /** `whatsapp`: el único número de WhatsApp que enlaza su sitio (`+598…`). */
  site: { readAt: string; pages: SitePages; instagram: string | null; facebook: string | null; whatsapp?: string | null } | null;
  /** El teléfono de Google mientras se le pregunta a WhatsApp por él; después se borra. */
  phone: { since: string; number: string; tries?: number } | null;
  whatsapp: PlaceWhatsapp | null;
  /** Lo que se averiguó del número que enlaza su sitio, si es otro que el de Google. Sin veredicto, no está. */
  siteWhatsapp?: { number: string; status: WaStatus; checkedAt: string } | null;
  reading: SiteReading | null;
  opinions: PlaceOpinions | null;
  /** Las opiniones que esperan a Claude, desde qué día. Se borran al leerlas. */
  unread: { since: string; texts: string[] } | null;
  /** Lo que no contestó, por paso. */
  detailsRetry: Retry | null;
  siteRetry: Retry | null;
  readingRetry: Retry | null;
}
/** Lo que WhatsApp dice del teléfono que un negocio tiene en Google Maps. */
export interface PlaceWhatsapp {
  status: WaStatus;
  /** MOBILE / FIXED_LINE. */
  lineType: string | null;
  checkedAt: string;
  /** De qué número habla (`phoneHash`): si Google cambió el teléfono, o su dueño pidió la baja, esto no se usa. */
  hash: string;
  /** Lo que la cuenta muestra a cualquiera. null mientras no se leyó. */
  profile: WaProfile | null;
  profileAt: string | null;
}
/** Intentos fallidos seguidos y desde qué día se puede volver a probar. */
export interface Retry {
  tries: number;
  after: string;
}

/** El estado del trabajo (`businessmetas`, un documento). */
export interface BusinessMeta {
  key: string;
  /** Pedidos a Google por mes calendario: `{ "2026-12": { nearby: 314, details: 40 } }`. */
  calls: Record<string, { nearby: number; details: number }>;
  /** Lecturas de Claude por día. */
  readings: Record<string, number>;
  rubros: Record<string, RubroState>;
}
export interface RubroState {
  /** Día en que terminó el último barrido bueno, y día en que ese barrido empezó. */
  sweptAt: string | null;
  sweptFrom: string | null;
  /** Cuántos negocios trajo. */
  found: number;
  /** El último barrido, bueno o no: cuándo empezó y, mientras no se cierre, por dónde va. */
  startedAt: string | null;
  state: SweepState | null;
  plan: SweepState["leaves"];
  /** Barridos flacos seguidos, con lo que trajo el último. */
  thin: { times: number; found: number } | null;
}
