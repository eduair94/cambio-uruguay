// The weeks before the site counted by itself: what Google Analytics saw of the pages of single items,
// from Uruguay. Read once, when the counter starts; the page says those days come from there.
import { ga4ConfigProblem, reportRows, runReports, exactDimension, type Ga4Row } from "../site-analytics/ga4";
import { SITE_HOSTS } from "../site-analytics/sourceKinds";
import { MODEL_PREFIX, type ViewDay, type ViewDirectory } from "./types";

/** Where an item has its own page. `id` keeps the other pages that hang from the same address out. */
const PAGES: ReadonlyArray<{ directory: ViewDirectory; path: string; prefix?: string; id?: RegExp }> = [
  { directory: "autos", path: "/autos-usados-uruguay/", id: /^(?!en-|hasta-)[a-z]+-.*\d/ },
  { directory: "motos", path: "/motos-usadas-uruguay/aviso/" },
  { directory: "alquileres", path: "/alquileres/" },
  { directory: "viviendas", path: "/venta-viviendas-uruguay/", id: /^(?:infocasas|casasweb)-\d+$/ },
  { directory: "computadoras", path: "/computadoras-usadas-uruguay/aviso/" },
  { directory: "monopatines", path: "/monopatines-electricos-uruguay/", prefix: MODEL_PREFIX },
  { directory: "bicicletas", path: "/bicicletas-electricas-uruguay/", prefix: MODEL_PREFIX },
  { directory: "celulares", path: "/celulares-uruguay/" },
  { directory: "sillas", path: "/sillas-escritorio-uruguay/" },
  { directory: "tiendas", path: "/tiendas-online-uruguay/" },
  { directory: "inmobiliarias", path: "/inmobiliarias-uruguay/" },
  { directory: "emprendimientos", path: "/emprendimientos-de-instagram-uruguay/cuenta/" },
  { directory: "apps", path: "/apps-hechas-en-uruguay/" },
  { directory: "residenciales", path: "/residenciales-para-adultos-mayores-uruguay/residencial/" },
];
/** Directories whose items barely change: an address that is not one of them is another page. */
const LIVE_ONLY: ReadonlySet<ViewDirectory> = new Set(["monopatines", "bicicletas", "celulares", "sillas", "tiendas", "inmobiliarias", "apps", "residenciales"]);

/** PURE. The item a page address belongs to, whatever language it was read in. */
export function itemOfPath(address: string): { directory: ViewDirectory; item: string } | null {
  let path: string;
  try {
    path = decodeURIComponent(address.split(/[?#]/)[0]!);
  } catch {
    return null;
  }
  path = path.replace(/^\/[a-z]{2}(?:-[A-Za-z]{2,4})?(?=\/)/, "").replace(/\/+$/, "");
  for (const page of PAGES) {
    if (!path.startsWith(page.path)) continue;
    const id = path.slice(page.path.length);
    if (!id || id.length > 120 || id.includes("/") || (page.id && !page.id.test(id))) return null;
    return { directory: page.directory, item: `${page.prefix ?? ""}${id}` };
  }
  return null;
}

/** PURE. The rows of the report as visits per item and day, for the days before `ownSince`. */
export function seedDays(rows: readonly Ga4Row[], ownSince: string, live: ReadonlyMap<ViewDirectory, ReadonlySet<string>>): ViewDay[] {
  const days = new Map<string, ViewDay>();
  for (const row of rows) {
    const day = String(row.date ?? "").replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
    const visits = Number(row.activeUsers);
    const found = itemOfPath(String(row.pagePath ?? ""));
    if (!found || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day >= ownSince || !(visits > 0)) continue;
    if (LIVE_ONLY.has(found.directory) && !live.get(found.directory)?.has(found.item)) continue;
    const key = [found.directory, found.item, day].join("\n");
    const known = days.get(key);
    if (known) known.visits += visits;
    else days.set(key, { ...found, day, visits, src: "ga4" });
  }
  return [...days.values()];
}

/** Every page of an item, per day, people from Uruguay on the site's own address. */
export async function readAnalytics(from: string, to: string): Promise<Ga4Row[]> {
  const problem = ga4ConfigProblem();
  if (problem) throw new Error("GA4 is not configured");
  const limit = 100_000;
  const [report] = await runReports([{
    dateRanges: [{ startDate: from, endDate: to }],
    dimensions: [{ name: "date" }, { name: "pagePath" }],
    metrics: [{ name: "activeUsers" }],
    dimensionFilter: {
      andGroup: {
        expressions: [
          exactDimension("countryId", "UY"),
          { filter: { fieldName: "hostName", inListFilter: { values: [...SITE_HOSTS] } } },
          { orGroup: { expressions: PAGES.map(page => ({ filter: { fieldName: "pagePath", stringFilter: { matchType: "CONTAINS", value: page.path } } })) } },
        ],
      },
    },
    limit,
  }]);
  const rows = reportRows(report);
  if (rows.length >= limit) throw new Error("GA4 report was cut");
  return rows;
}
