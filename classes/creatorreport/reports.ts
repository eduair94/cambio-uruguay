// Los reportes de GA4 del informe de un creador y su lectura. Puro: arma los pedidos y lee las
// respuestas; quien llama hace la red (`runReports`).
//
// Tres cosas que se miden distinto, a propósito:
//   - Las VISTAS de las páginas donde están sus videos, sólo desde Uruguay: buena parte del tráfico
//     de afuera es automatizado (ver la fila de currency-site-analytics en AGENTS.md) y vistas de
//     robots no le dicen nada a un creador.
//   - Las REPRODUCCIONES (`video_play`) y los CLICS hacia YouTube (`creator_click`), de todos los
//     países: son gestos de una persona, no visitas.
//   - Todo filtrado por `hostName`: la propiedad la usan también los servidores de desarrollo.
//
// Las dimensiones `customEvent:video_id`, `customEvent:creator_id` y `customEvent:link_kind` se
// registraron en GA4 el 10/12/2026 y sólo tienen datos desde ese día (`DIMS_SINCE`). Antes de eso:
// las reproducciones por video no existen, y los clics se cuentan por la ruta donde ocurrieron
// (`customEvent:content_path`, registrada desde septiembre), sólo en las páginas donde no hay videos
// de otro creador.
import type { Ga4Report, Ga4ReportRequest } from "../site-analytics/ga4";
import { exactDimension, reportRows } from "../site-analytics/ga4";
import { stripLocale } from "../insights/paths";
import { publicPath } from "../site-analytics/refresh";
import { SITE_HOSTS } from "../site-analytics/sourceKinds";
import { creatorPages, exclusivePages, type CreatorCatalog } from "./catalog";
import type { MonthWindow } from "./month";

/** Desde este día GA4 guarda `video_id`, `creator_id` y `link_kind`. */
export const DIMS_SINCE = "2026-12-10";

export const DIM_VIDEO_ID = "customEvent:video_id";
export const DIM_CREATOR_ID = "customEvent:creator_id";
export const DIM_LINK_KIND = "customEvent:link_kind";
export const DIM_CONTENT_PATH = "customEvent:content_path";

export type ReportKey = "pageViews" | "plays" | "clicksByKind" | "clicksByPath";

export interface NamedRequest {
  key: ReportKey;
  request: Ga4ReportRequest;
}

const onSite = { filter: { fieldName: "hostName", inListFilter: { values: [...SITE_HOSTS] } } };
const and = (...expressions: any[]) => ({ andGroup: { expressions } });
const or = (...expressions: any[]) => ({ orGroup: { expressions } });
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** La ruta en castellano o con cualquier prefijo de idioma de dos letras, con o sin barra final. */
const pathRegex = (page: string) => ({
  filter: { fieldName: "pagePath", stringFilter: { matchType: "FULL_REGEXP", value: `^(/[a-z]{2})?${escapeRe(page)}/?$` } },
});
const HOME_REGEX = { filter: { fieldName: "pagePath", stringFilter: { matchType: "FULL_REGEXP", value: "^(/[a-z]{2})?/?$" } } };

export interface ReportPlanInput {
  catalog: CreatorCatalog;
  creatorId: string;
  window: MonthWindow;
  /** Las dimensiones que la propiedad acepta (`ga4Metadata`): un pedido con una que no existe falla entero. */
  dimensions: readonly string[];
}

/** Los pedidos de un creador para un mes. */
export function buildReportRequests({ catalog, creatorId, window, dimensions }: ReportPlanInput): NamedRequest[] {
  const have = new Set(dimensions);
  const dateRanges = [{ startDate: window.startDate, endDate: window.endDate }];
  const pages = creatorPages(catalog, creatorId);
  const onHome = catalog.homeCreatorId === creatorId;
  const videoIds = catalog.videos.filter((v) => v.creatorId === creatorId).map((v) => v.videoId);
  const out: NamedRequest[] = [];

  const pathFilters = [...pages.map(pathRegex), ...(onHome ? [HOME_REGEX] : [])];
  if (pathFilters.length) {
    out.push({
      key: "pageViews",
      request: {
        dateRanges,
        dimensions: [{ name: "pagePath" }],
        metrics: [{ name: "screenPageViews" }],
        dimensionFilter: and(onSite, exactDimension("countryId", "UY"), or(...pathFilters)),
        limit: 1000,
      },
    });
  }
  if (have.has(DIM_VIDEO_ID) && videoIds.length && window.endDate >= DIMS_SINCE) {
    out.push({
      key: "plays",
      request: {
        dateRanges,
        dimensions: [{ name: DIM_VIDEO_ID }],
        metrics: [{ name: "eventCount" }],
        dimensionFilter: and(
          onSite,
          exactDimension("eventName", "video_play"),
          { filter: { fieldName: DIM_VIDEO_ID, inListFilter: { values: videoIds } } }
        ),
        limit: 500,
      },
    });
  }
  if (have.has(DIM_CREATOR_ID) && have.has(DIM_LINK_KIND) && window.endDate >= DIMS_SINCE) {
    out.push({
      key: "clicksByKind",
      request: {
        dateRanges,
        dimensions: [{ name: DIM_LINK_KIND }],
        metrics: [{ name: "eventCount" }],
        dimensionFilter: and(onSite, exactDimension("eventName", "creator_click"), exactDimension(DIM_CREATOR_ID, creatorId)),
        limit: 100,
      },
    });
  }
  if (have.has(DIM_CONTENT_PATH) && window.startDate < DIMS_SINCE) {
    out.push({
      key: "clicksByPath",
      request: {
        dateRanges,
        dimensions: [{ name: DIM_CONTENT_PATH }],
        metrics: [{ name: "eventCount" }],
        dimensionFilter: and(onSite, exactDimension("eventName", "creator_click")),
        limit: 2000,
      },
    });
  }
  return out;
}

export interface PageStat {
  path: string;
  viewsUy: number;
  /** Los videos suyos embebidos ahí. */
  videoIds: string[];
}

export interface CreatorMonthStats {
  creatorId: string;
  window: MonthWindow;
  pages: PageStat[];
  pageViewsUy: number;
  /** Vistas de la portada desde Uruguay, si la portada lo muestra; `null` si no. */
  homeViewsUy: number | null;
  plays: {
    /** `false` = este mes no se pudo medir por video (antes de `DIMS_SINCE`). */
    measured: boolean;
    /** Medido sólo desde `DIMS_SINCE` (el mes empieza antes). */
    partialSince: string | null;
    total: number;
    byVideo: { videoId: string; title: string; plays: number }[];
  };
  clicks: {
    /** `null` = no hubo forma de medirlos. */
    total: number | null;
    /** El desglose por tipo de enlace; vacío si no se pudo medir. */
    byKind: { kind: string; count: number }[];
    /** El desglose existe sólo desde este día (el mes empieza antes). */
    kindsSince: string | null;
  };
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const NOT_SET = "(not set)";

/** Lee las respuestas, en el orden de los pedidos que armó `buildReportRequests`. */
export function readCreatorStats(
  input: Omit<ReportPlanInput, "dimensions">,
  requests: NamedRequest[],
  reports: Ga4Report[]
): CreatorMonthStats {
  const { catalog, creatorId, window } = input;
  const byKey = new Map<ReportKey, Ga4Report | undefined>();
  requests.forEach((r, i) => byKey.set(r.key, reports[i]));
  const onHome = catalog.homeCreatorId === creatorId;
  const videos = catalog.videos.filter((v) => v.creatorId === creatorId);

  // Vistas por página (y de la portada).
  const views = new Map<string, number>();
  let homeViews = 0;
  for (const row of reportRows(byKey.get("pageViews"))) {
    const path = stripLocale(publicPath(String(row.pagePath ?? ""))).path;
    const n = num(row.screenPageViews);
    if (path === "/") homeViews += n;
    else views.set(path, (views.get(path) ?? 0) + n);
  }
  const pages: PageStat[] = creatorPages(catalog, creatorId)
    .map((path) => ({
      path,
      viewsUy: views.get(path) ?? 0,
      videoIds: videos.filter((v) => v.pages.includes(path)).map((v) => v.videoId),
    }))
    .sort((a, b) => b.viewsUy - a.viewsUy || a.path.localeCompare(b.path));

  // Reproducciones por video.
  const playsMeasured = byKey.has("plays");
  const playsBy = new Map<string, number>();
  for (const row of reportRows(byKey.get("plays"))) {
    const id = String(row[DIM_VIDEO_ID] ?? "");
    if (!id || id === NOT_SET) continue;
    playsBy.set(id, (playsBy.get(id) ?? 0) + num(row.eventCount));
  }
  const byVideo = videos
    .map((v) => ({ videoId: v.videoId, title: v.title, plays: playsBy.get(v.videoId) ?? 0 }))
    .filter((v) => v.plays > 0)
    .sort((a, b) => b.plays - a.plays || a.title.localeCompare(b.title));

  // Clics hacia YouTube.
  const kinds = new Map<string, number>();
  for (const row of reportRows(byKey.get("clicksByKind"))) {
    const raw = String(row[DIM_LINK_KIND] ?? "");
    const kind = !raw || raw === NOT_SET ? "otro" : raw;
    kinds.set(kind, (kinds.get(kind) ?? 0) + num(row.eventCount));
  }
  const byKind = [...kinds.entries()].map(([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count);
  const kindTotal = byKind.reduce((s, k) => s + k.count, 0);

  const attributable = new Set([...exclusivePages(catalog, creatorId), ...(onHome ? ["/"] : [])]);
  let pathTotal = 0;
  for (const row of reportRows(byKey.get("clicksByPath"))) {
    const path = stripLocale(publicPath(String(row[DIM_CONTENT_PATH] ?? ""))).path;
    if (attributable.has(path)) pathTotal += num(row.eventCount);
  }

  const hasKinds = byKey.has("clicksByKind");
  const hasPaths = byKey.has("clicksByPath");
  let clicksTotal: number | null = null;
  if (hasKinds && hasPaths) clicksTotal = Math.max(kindTotal, pathTotal);
  else if (hasKinds) clicksTotal = kindTotal;
  else if (hasPaths) clicksTotal = pathTotal;

  const startsBefore = window.startDate < DIMS_SINCE;
  const playsTotal = byVideo.reduce((s, v) => s + v.plays, 0);
  return {
    creatorId,
    window,
    pages,
    pageViewsUy: pages.reduce((s, p) => s + p.viewsUy, 0),
    homeViewsUy: onHome ? homeViews : null,
    plays: {
      measured: playsMeasured,
      partialSince: playsMeasured && startsBefore ? DIMS_SINCE : null,
      total: playsTotal,
      byVideo,
    },
    clicks: {
      total: clicksTotal,
      byKind: hasKinds ? byKind : [],
      kindsSince: hasKinds && startsBefore ? DIMS_SINCE : null,
    },
  };
}

/** Un mes sin una sola vista, reproducción ni clic no se manda: no hay nada que contar. */
export function hasAnything(stats: CreatorMonthStats): boolean {
  return stats.pageViewsUy > 0 || (stats.homeViewsUy ?? 0) > 0 || stats.plays.total > 0 || (stats.clicks.total ?? 0) > 0;
}
