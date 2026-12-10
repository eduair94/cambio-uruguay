import { parseCreatorCatalog } from "../../classes/creatorreport/catalog";
import type { Ga4Report } from "../../classes/site-analytics/ga4";

/** Lo que devuelve `/api/creator-videos`, con un segundo creador para probar páginas compartidas. */
export const RAW_CATALOG = {
  creators: [
    { id: "javier", name: "Javier Gutiérrez | El Lado Humano del Dinero", handle: "@JavierGutierrezFinanzas" },
    { id: "otra", name: "Otra Persona", handle: "@otra" },
  ],
  videos: [
    { videoId: "3pr3cvroY6s", title: "¿Débito o Crédito?", publishedAt: "2026-11-12", creatorId: "javier", pages: ["/tarjetas-de-debito-uruguay", "/inversiones-uruguay"] },
    { videoId: "he3SyAROyxU", title: "¿Prex o Gletir?", publishedAt: "2026-10-22", creatorId: "javier", pages: ["/inversiones-uruguay"] },
    { videoId: "AAAAAAAAAAA", title: "Video de otra", publishedAt: "2026-10-01", creatorId: "otra", pages: ["/inversiones-uruguay"] },
  ],
  home: { creatorId: "javier", videoIds: ["3pr3cvroY6s"] },
};

export const catalog = () => parseCreatorCatalog(RAW_CATALOG);

export const ALL_DIMS = ["customEvent:video_id", "customEvent:creator_id", "customEvent:link_kind", "customEvent:content_path"];

/** Un reporte de GA4 con las cabeceras y filas dadas. */
export function report(dims: string[], metrics: string[], rows: Array<Array<string | number>>): Ga4Report {
  return {
    dimensionHeaders: dims.map((name) => ({ name })),
    metricHeaders: metrics.map((name) => ({ name })),
    rows: rows.map((r) => ({
      dimensionValues: r.slice(0, dims.length).map((v) => ({ value: String(v) })),
      metricValues: r.slice(dims.length).map((v) => ({ value: String(v) })),
    })),
  };
}
