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
  /** Estable mientras no cambien el nombre ni la dirección: identidad de la tarjeta. */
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
  entries: ResidencialEntry[];
  /** Direcciones de Montevideo ya preguntadas al geocodificador y el barrio que dieron. No sale en la API. */
  barrios: BarrioLookup[];
}
