// Lo que dice la página OFICIAL de un emisor sobre dónde vale su beneficio en una marca.
//
// Cada emisor lo publica distinto (ver los lectores de esta carpeta), y todos terminan en esta forma:
// una lista de locales (`sites`) o, si el emisor sólo nombra departamentos, esos departamentos.
// Las páginas de los emisores son la última palabra: un local de Tengui o de Bankos que todas ellas
// ponen en otro lado deja de ofrecer ese beneficio (ver `verify.ts`).

export interface LatLng {
  lat: number;
  lng: number;
}

/** Un local como lo publica el emisor. */
export interface OfficialSite {
  /** Como lo escribe el emisor: «Santiago Vázquez 1251, Pocitos», «Punta Carretas Shopping». */
  text: string;
  /** El departamento que la página le asigna («Locales en Maldonado:»), o null. */
  department: string | null;
  /** El punto que publica el propio emisor (Santander, o el pin de Maps de BBVA ya resuelto). */
  point: LatLng | null;
  /** El enlace de Maps que publica el emisor, sin resolver todavía (BBVA). */
  mapsLink: string | null;
  /** Teléfono del local, si el emisor lo publica. */
  phone: string | null;
}

export interface OfficialListing {
  /** Emisor del beneficio, con el id del sitio (`clubelpais`, `bbva`, `santander`, `scotiabank`). */
  bankId: string;
  /** La página oficial que se leyó. */
  url: string;
  /** Los textos de `sites`, para mostrarlos (la forma que lee el app desde el 21/12/2026). */
  places: string[];
  /** Los locales donde vale, uno por uno. Vacío si el emisor no nombra ninguno. */
  sites: OfficialSite[];
  /** Sin locales: los departamentos donde vale (Scotiabank). Vacío = no lo dice. */
  departments: string[];
  /** El emisor dice que vale en todos los locales de la marca: no descarta ninguno. */
  chainWide: boolean;
  /** Teléfono comercial que publica el emisor, si lo hay. */
  phone: string | null;
}

/** Arma un listado con `places` derivado de `sites`, para que las dos listas no se desparejen. */
export function officialListing(
  fields: Omit<OfficialListing, "places" | "departments"> & { departments?: string[] },
): OfficialListing {
  return { ...fields, departments: fields.departments ?? [], places: fields.sites.map((site) => site.text) };
}
