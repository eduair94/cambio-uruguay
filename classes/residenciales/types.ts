// El directorio de residenciales y hogares para personas mayores: /residenciales-para-adultos-mayores-uruguay.
// Mirror de la forma pública: app/utils/residenciales.ts.

export const RESIDENCIALES_KEY = "uy";

/**
 * Hasta dónde llegó en el trámite del Decreto 356/016, según la lista oficial más avanzada que lo nombra:
 * `habilitado` (la lista vigente del MSP), `estuvo-habilitado` (una lista anterior y no la vigente),
 * `certificado-social` (la del MIDES, segunda etapa) o `registro` (el certificado del MSP, primera etapa).
 */
export type ResidencialStatus = "habilitado" | "estuvo-habilitado" | "certificado-social" | "registro";

/** Una fila de cualquiera de las listas, ya leída. */
export interface ListedHome {
  name: string;
  department: string;
  locality: string | null;
  address: string | null;
  phones: string[];
  /** Plazas habilitadas; sólo las listas de habilitados las traen. */
  places: number | null;
  /** Año del certificado de registro; sólo la lista de certificados lo trae. */
  year: number | null;
}

/** Una edición de la lista de habilitados: «junio de 2026». `month` es AAAA-MM. */
export interface LicensedEdition {
  month: string;
  homes: ListedHome[];
}

export interface ResidencialEntry {
  /** Identidad de la ficha: sale del nombre y la dirección, y se conserva cuando una lista los escribe distinto (`keepIds`). */
  id: string;
  name: string;
  status: ResidencialStatus;
  department: string;
  locality: string | null;
  /** Barrio de Montevideo (INE, por la coordenada de la dirección) o balneario de Ciudad de la Costa. */
  area: string | null;
  address: string | null;
  phones: string[];
  places: number | null;
  /** Año del último certificado de registro del MSP, si figura en esa lista. */
  registeredIn: number | null;
  /** Figura en la lista de certificados sociales del MIDES. */
  socialCertificate: boolean;
  /**
   * La última edición de habilitados que lo nombraba, si ya NO está en la vigente. Sólo se dice cuando
   * nada en la lista vigente se le parece (ver merge.ts): un cruce fallado acusaría a un negocio real.
   */
  lastLicensed: string | null;
}

/** Un servicio que el sitio web del residencial nombra, con la frase que lo dice. */
export interface SiteService {
  /** Clave de `SITE_SERVICES` (website.ts); el nombre visible está en app/utils/residenciales.ts. */
  key: string;
  quote: string;
}
/** La última lectura buena del sitio web propio (website.ts). */
export interface SiteSurvey {
  url: string;
  /** Día en que se leyó. */
  readAt: string;
  /** Fotos que publica el sitio, sin revisar: incluyen retratos y bancos de imágenes. No se muestran tal cual. */
  photos: string[];
  services: SiteService[];
  instagram: string | null;
  facebook: string | null;
  /** Alguna página o alguna foto no contestó: lo que falta no quiere decir que ya no esté. */
  partial?: boolean;
}

/** Lo que se guarda de la ficha de Google Maps. Las opiniones y las fotos no: se piden en vivo. */
export interface GoogleFacts {
  placeId: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  phone: string | null;
  website: string | null;
  rating: number | null;
  count: number;
  /** Google lo da por cerrado definitivamente. */
  closed: boolean;
}

/**
 * Lo que se averiguó de UN residencial fuera de las listas oficiales (`residencialprofiles`). Se guarda
 * apenas llega, así una corrida cortada no vuelve a pagar nada, y cada parte lleva la fecha de su lectura.
 */
export interface ResidencialProfile {
  /** El `id` de la ficha. */
  homeId: string;
  google: GoogleFacts | null;
  /** Día en que se buscó o releyó su ficha de Google; null si nunca. */
  googleDay: string | null;
  /** El punto de su dirección, sólo cuando no hay ficha de Google. */
  point: { lat: number; lng: number } | null;
  pointDay: string | null;
  site: SiteSurvey | null;
  /** Día del último intento de leer su sitio, haya andado o no. */
  siteDay: string | null;
}

/** Una ficha del directorio: la entrada de las listas más lo averiguado, sin los textos largos. */
export interface PublishedEntry extends ResidencialEntry {
  /** La dirección de su página; no cambia una vez dada. */
  slug: string;
  lat: number | null;
  lng: number | null;
  /** Puntaje en Google Maps, con el día en que se leyó. */
  google: { placeId: string; rating: number | null; count: number; closed: boolean; day: string } | null;
  website: string | null;
  instagram: string | null;
  facebook: string | null;
  /** Fotos de la casa que publica su sitio web, enlazadas; sólo las revisadas (reviewed.json). */
  photos: string[];
  /** Claves de los servicios que nombra su sitio web. */
  services: string[];
}

export interface BarrioLookup {
  address: string;
  barrio: string | null;
  /** Día en que se preguntó. */
  day: string;
}

export interface ResidencialesSnapshot {
  key: string;
  generatedAt: string;
  /** Día (Uruguay) de la última lectura de las listas. */
  readAt: string;
  /** Las fechas que declara cada lista, no las de nuestra lectura. */
  editions: { licensed: string; licensedUrl: string; social: string; registry: string };
  entries: PublishedEntry[];
  /** Direcciones de Montevideo ya preguntadas al geocodificador y el barrio que dieron. No sale en la API. */
  barrios: BarrioLookup[];
  /** Las direcciones de página de las fichas que ya no están: no se le dan a otra. No sale en la API. */
  retired?: Array<{ id: string; slug: string }>;
}
