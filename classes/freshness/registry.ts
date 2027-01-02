// What the site publishes from a stored document, and how old it may get before somebody has to know.
//
// Every job keeps its last good document when a run fails, which is right for the page and silent for us: the
// loan ranking sat on its 2026-11-08 snapshot for 47 days with every run ending in 0. Each limit leaves room
// for two or three missed runs of its job.

import { RUBROS } from "../negocios/rubros";

export interface Watched {
  what: string;
  db: "app" | "api";
  collection: string;
  /** Without it, the newest document of the collection. */
  key?: string;
  maxDays: number;
  /** Path of the field with the day the source was read, when the document is also rewritten without reading it. */
  stamp?: string;
  /** Its first run may take weeks: until there is a document, nothing went stale. */
  filling?: true;
}

const app = (maxDays: number, collection: string, key: string | undefined, what: string, stamp?: string): Watched => ({
  db: "app",
  collection,
  key,
  maxDays,
  what,
  stamp,
});
const api = (maxDays: number, collection: string, key: string | undefined, what: string): Watched => ({ db: "api", collection, key, maxDays, what });

export const WATCHED: readonly Watched[] = [
  api(3, "bcu_rates_datas", "bcu_rates_data", "topes de usura del BCU"),
  api(9, "loan_rates_datas", "loan_rates_data", "tasas de préstamos"),
  app(10, "loantiersnapshots", "uy-personal-loans", "ranking de préstamos", "asOf"),
  api(3, "costs_datas", "costs_data", "costo de vida"),
  api(3, "uy_figures_datas", "uy_figures_data", "cifras de Uruguay (SMN, BPC, boleto)"),
  api(10, "financing_datas", "financing_data", "tasas de financiación"),
  api(3, "banks_news_datas", "banks_news:es", "noticias de bancos"),
  api(10, "aduana_datas", "aduana_data", "aduana"),
  api(1, "regional_datas", "regional_snapshot", "cotizaciones de la región"),
  api(3, "combustibles_metas", "combustibles", "combustibles"),
  api(3, "salario_real_snapshots", "uy", "salario real"),
  api(3, "bcu_registry_metas", "registry", "registro de casas del BCU"),
  app(2, "bankossnapshots", "latest", "descuentos con tarjeta (Bankos)"),
  app(2, "kinguisnapshots", "latest", "descuentos con tarjeta (Tengui)"),
  app(3, "bankbenefitsnapshots", "latest", "topes de los descuentos"),
  app(3, "rentalmetas", "uy-rentals-last-full", "alquileres"),
  app(3, "propertysalecatalogmetas", "uy-sales", "viviendas en venta", "lastSourceReadAt"),
  app(3, "propertypanelmetas", "uy", "panel de propiedades"),
  app(3, "propertypanelmetas", "google", "inmobiliarias en Google Maps"),
  app(3, "landmetas", "uy-land", "terrenos en venta", "sourceReadAt"),
  app(3, "depositometas", "uy", "depósitos y galpones"),
  app(3, "propertyopportunitysnapshots", "rent", "oportunidades de alquiler", "snapshot.sourceReadAt"),
  app(3, "propertyopportunitysnapshots", "sale", "oportunidades de venta", "snapshot.sourceReadAt"),
  app(2, "carcatalogmetas", "uy-cars", "autos usados"),
  app(3, "carcatalogmetas", "uy-cars-new", "autos 0 km", "meta.lastReadAt"),
  app(4, "carcatalogmetas", "uy-ev-compare", "ventas de los eléctricos comparados", "meta.sales.readAt"),
  app(4, "carcatalogmetas", "uy-ev-compare", "páginas de los importadores de eléctricos", "meta.sheetsReadAt"),
  app(3, "carreviewmetas", "run", "puntaje de dueños de los autos", "workedAt"),
  app(2, "motocatalogmetas", "uy-motos", "motos usadas"),
  app(2, "computermetas", "uy-computadoras", "computadoras usadas"),
  app(3, "computermetas", "uy-computadoras-refs", "precios de componentes"),
  app(3, "computermetas", "uy-computadoras-eeuu", "precios de componentes en EE.UU."),
  app(2, "computermetas", "uy-computadoras-armados", "armados de PC"),
  app(100, "pcgames", undefined, "requisitos de los juegos de PC", "readAt"),
  { ...app(2, "advertdescriptions", undefined, "textos de los avisos", "seenAt"), filling: true },
  app(2, "closedlistingmetas", "uy", "avisos vendidos y retirados"),
  app(3, "closedlistingmetas", "uy", "bajas que contesta InfoCasas", "answeredAt.infocasas"),
  app(3, "closedlistingmetas", "uy", "bajas que contesta Casasweb", "answeredAt.casasweb"),
  app(3, "closedlistingmetas", "uy", "bajas que contesta Gallito", "answeredAt.elpais"),
  app(2, "directoryviewsnapshots", "run", "lo más visto de cada directorio"),
  app(2, "phonemeta", "celulares-uruguay", "celulares"),
  app(2, "equiparmeta", "equipar-casa-uruguay", "equipar la casa"),
  app(2, "movilidadmeta", "movilidad-electrica-uruguay", "monopatines y bicicletas eléctricas"),
  app(3, "cortacespedmetas", "cortadoras-de-cesped-uruguay", "cortadoras de césped"),
  app(3, "solarmetas", "paneles-solares-equipos", "equipos solares"),
  app(3, "contenedormetas", "contenedores-uruguay", "contenedores"),
  app(3, "tecnologiametas", "tecnologia-uruguay", "consolas, tablets, monitores y relojes"),
  app(2, "productosvidameta", "productos-que-te-cambian-la-vida-uruguay", "productos que te cambian la vida"),
  app(3, "marketseriesmetas", "run", "series de precios"),
  app(3, "markettrendmetas", "summary", "termómetro del mercado"),
  app(3, "transportsnapshots", undefined, "auto, moto u ómnibus"),
  app(3, "lrmsnapshots", "uy", "letras de regulación monetaria"),
  app(3, "inerentsnapshots", "montevideo", "alquileres por barrio del INE"),
  app(3, "publiccallmetas", "uy", "llamados públicos"),
  app(3, "scenariometas", undefined, "escenarios del dólar"),
  app(3, "armadorsnapshots", "mvd", "armadores de muebles"),
  app(20, "desarmaderossnapshots", "uy", "desarmaderos"),
  app(10, "residencialessnapshots", "uy", "residenciales"),
  app(3, "businessdirectories", undefined, "directorio de negocios"),
  { ...app(5, "shopsalemetas", "uy", "locales comerciales en venta"), filling: true },
  ...RUBROS.map(({ key }): Watched => ({ ...app(66, "businessdirectories", key, `${key} de Google Maps`, "sweptAt"), filling: true })),
  app(3, "businessniches", "uy", "dónde falta cada rubro"),
  app(3, "dentalpricechecks", "uy", "revisión de los precios de dentista", "checkedAt"),
  { ...app(3, "officialservicechecks", "uy", "revisión de los services oficiales", "checkedAt"), filling: true },
  { ...app(120, "officialservicechecks", "uy", "services oficiales que hay que releer a mano", "byHandAt"), filling: true },
  app(10, "usefulappssnapshots", "uy", "apps útiles"),
  app(10, "incubatedprojectmetas", "uy", "ideas para retomar"),
  app(2, "emprendimientometas", "current", "emprendimientos de Instagram"),
  app(2, "videossnapshots", "uy", "videos de economía"),
  { ...app(4, "videopages", undefined, "páginas de videos", "summarizedAt"), filling: true },
  { ...app(10, "videoweeklies", undefined, "resumen semanal de videos", "createdAt"), filling: true },
  { ...app(3, "tiktokclips", undefined, "videos de TikTok de Uruguay", "judgedAt"), filling: true },
  app(3, "siteanalyticssnapshots", "site", "estadísticas del sitio"),
  app(3, "searchconsolesnapshots", "gsc_snapshot", "estadísticas de búsqueda"),
];
