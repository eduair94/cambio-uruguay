// Una ficha de /apps-hechas-en-uruguay/<slug>: el documento de `hechasenuyapps` en la base del APP.
// La escriben `npm run apps_uy_upsert` (contenido, validado por validate.ts) y el job
// `currency-apps-uy` (salud y capturas); el app sólo la lee. Espejo de los tipos de
// app/utils/appsHechasEnUruguay.ts, que no se importan desde acá porque `app/` es otro paquete.

export const APPS_UY_CATEGORIES = [
  "transporte",
  "plata",
  "salidas",
  "deporte",
  "dia-a-dia",
  "herramientas",
  "juegos",
  "negocios",
  "codigo-abierto",
] as const;
export type AppUyCategory = (typeof APPS_UY_CATEGORIES)[number];

export const APPS_UY_PLATFORMS = ["web", "android", "ios", "windows", "mac", "linux", "consola", "api", "biblioteca"] as const;
export type AppUyPlatform = (typeof APPS_UY_PLATFORMS)[number];

/** El género de un juego (sólo la categoría «juegos»): el filtro de /juegos-hechos-en-uruguay. */
export const APPS_UY_GENRES = [
  "estrategia",
  "accion",
  "rol",
  "terror",
  "aventura",
  "deporte",
  "cartas",
  "ingenio",
  "simulacion",
] as const;
export type AppUyGenre = (typeof APPS_UY_GENRES)[number];

/** De dónde sale lo de "hecho en Uruguay", de más fuerte a más débil (ver app/utils/appsHechasEnUruguay.ts). */
export const APPS_UY_ORIGINS = [
  "hecha-por-uruguayos",
  "domicilio-en-uruguay",
  "camara-uruguaya",
  "para-uruguay",
  "hilo",
] as const;
export type AppUyOrigin = (typeof APPS_UY_ORIGINS)[number];

export const APPS_UY_PRICE_KINDS = ["gratis", "pago", "freemium", "codigo-abierto"] as const;
export type AppUyPriceKind = (typeof APPS_UY_PRICE_KINDS)[number];

export type AppUyStatus = "published" | "draft" | "hidden";
export type AppUyShotKind = "desktop" | "mobile";

export interface AppUyStep {
  title: string;
  text: string;
}

export interface AppUyFaq {
  q: string;
  a: string;
}

export interface AppUySource {
  label: string;
  url: string;
  /** YYYY-MM-DD: el día en que se leyó. */
  readAt: string;
}

export interface AppUyShotMeta {
  kind: AppUyShotKind;
  hash: string;
  w: number;
  h: number;
  capturedAt: string;
  /** El `<title>` de la web cuando se capturó: si cambia, se recaptura. */
  alt: string;
}

export interface AppUyHealth {
  checkedAt: string | null;
  ok: boolean | null;
  status: number | null;
  downSince: string | null;
}

export type AppUySteamState = "disponible" | "acceso-anticipado" | "proximamente";

/** Lo que el job lee de Steam (classes/apps-uy/steam.ts); el contenido de la ficha no depende de esto. */
export interface AppUySteamInfo {
  state: AppUySteamState;
  /** YYYY-MM-DD; en un juego que no salió, sólo si el estudio anunció fecha. */
  releaseDate: string | null;
  releasePrecision: "dia" | "mes" | "trimestre" | "anio" | null;
  isFree: boolean;
  /** En pesos uruguayos, sin rebajas. null = gratis o todavía sin precio. */
  listPriceUyu: number | null;
  coverUrl: string | null;
  screenshots: string[];
  reviews: { count: number; percentPositive: number } | null;
  checkedAt: string;
}

export interface AppUyHistoryEntry {
  at: string;
  by: string;
  fields: string[];
}

/** Lo que se carga a mano (script): todo menos lo que escribe el job y las fechas de alta/edición. */
export interface AppUyInput {
  slug: string;
  status: AppUyStatus;
  name: string;
  url?: string;
  urlLabel?: string;
  docs?: string;
  platforms: AppUyPlatform[];
  android?: { id: string };
  ios?: { id: string };
  /** Id numérico de la ficha de Steam. */
  steam?: { id: string };
  category: AppUyCategory;
  /** Obligatorio en «juegos» y sólo ahí. */
  genre?: AppUyGenre;
  /** Qué hace, en una o dos frases (el `what` de la tarjeta). */
  summary: string;
  tagline: string;
  howItWorks: AppUyStep[];
  features: string[];
  audience: string;
  price?: string;
  priceKind: AppUyPriceKind | null;
  publisher?: string;
  uruguayBy: AppUyOrigin;
  origin: string;
  originSource?: string;
  note?: string;
  faq: AppUyFaq[];
  sources: AppUySource[];
  verifiedAt: string;
}

export interface AppUy extends AppUyInput {
  listedAt: string;
  updatedAt: string;
  shots: AppUyShotMeta[];
  health: AppUyHealth;
  steamInfo?: AppUySteamInfo | null;
  history: AppUyHistoryEntry[];
}

export const APPS_UY_EMPTY_HEALTH: AppUyHealth = Object.freeze({ checkedAt: null, ok: null, status: null, downSince: null });
