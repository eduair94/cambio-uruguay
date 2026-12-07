// npm run car_reference [-- --catalog=<archivo.json.gz>]
//
// Arma classes/autos/catalog/dimensionReference.ts: las medidas de cada generación de los modelos
// del directorio de autos, del `Infobox automobile` de Wikipedia en inglés (API de MediaWiki,
// identificándose, de a 20 artículos por pedido). Se corre a mano cuando aparecen modelos nuevos y
// se revisa el diff: imprime los modelos donde la referencia y las fichas de los avisos difieren.
//
// Los datos son hechos (medidas de fábrica); el texto de Wikipedia es CC BY-SA y no se copia. La
// página nombra y enlaza el artículo del que salió cada cifra.
import "dotenv/config";
import fs from "fs";
import path from "path";
import { gunzipSync } from "zlib";
import type { CarBodyType } from "../../classes/autos/bodyType";
import { readGenerations, referenceFrom, type InfoboxGeneration } from "../../classes/autos/catalog/infobox";
import type { ReferenceRow } from "../../classes/autos/catalog/reference";

const OUT = path.join(process.cwd(), "classes/autos/catalog/dimensionReference.ts");
const UA = "CambioUruguayBot/1.0 (+https://cambio-uruguay.com/autos-usados-uruguay; car dimensions)";
const MIN_ADVERTS = 3;
const FIRST_YEAR = 1980;
const LAST_YEAR = new Date().getFullYear() + 1;

/** Modelos donde el artículo describe OTRO auto, revisados contra el catálogo el 2026-12-03. */
const EXCLUDED = new Set([
  "chevrolet-aveo", // el artículo suma el Sonic (T300) y el Aveo chino al G3 que se vendió acá
  "chevrolet-classic", // el Classic de EE.UU.; acá es el Corsa sedán
  "chevrolet-s10", // la S-10 de EE.UU. (1,61 m de alto); acá es la de Brasil
  "chevrolet-s-10",
  "chevrolet-sail", // el de acá es otra serie
  "chevrolet-cruze", // el artículo mezcla el Suzuki Cruze (3,6 m)
  "citroen-aircross", // el C3 Aircross europeo y el de Brasil
  "fiat-pulse", // la caja es la del Fastback
  "fiat-fastback",
  "ford-ecosport", // sin la rueda de auxilio colgada, que es como se vende acá
  "ford-fiesta-kinetic",
  "honda-fit", // el sedán (City/Fit Aria) bajo el mismo nombre
  "land-rover-discovery", // los avisos mezclan Discovery y Discovery Sport
  "lifan-foison",
  "nissan-march", // el Micra K14 europeo
  "nissan-sentra", // el Tsuru mexicano (B13) siguió hasta 2017
  "peugeot-207", // acá es el 207 Compact, sobre el 206
  "peugeot-bipper",
  "renault-clio", // el Clio II se fabricó en la región hasta 2016
  "suzuki-alto", // el de acá es el Alto 800 indio
  "suzuki-alto-800",
  "toyota-hilux", // cabina simple, extendida y doble bajo el mismo nombre
  "volkswagen-crossfox",
  "volkswagen-gol", // G2 a G4 convivieron con el G5
  "volkswagen-suran", // el artículo es el del Fox
]);

/**
 * Filas leídas a mano del artículo, donde la ficha de Mercado Libre es la de otro auto y el infobox
 * junta versiones que el lector no separa (tres y cinco puertas, cabinas). Revisadas el 2026-12-03.
 */
const BY_HAND: Record<string, readonly ReferenceRow[]> = {
  // Doble cabina con caja de 5'8", la que se vende acá; la ficha de 2021 a 2023 dice 4,94 m.
  "chevrolet-silverado": [["pickup", 2019, 2027, 5885, 2062, 1920, 3744, "Chevrolet Silverado"]],
  // El Aveo T300 con otro nombre; del 2022 en adelante el artículo describe otro Aveo. La ficha del sedán es la del hatchback.
  "chevrolet-sonic": [
    ["hatchback", 2011, 2020, 4039, 1735, 1516, 2525, "Chevrolet Aveo"],
    ["sedan", 2011, 2020, 4397, 1735, 1516, 2525, "Chevrolet Aveo"],
  ],
  // Cinco puertas. La ficha de 2006 a 2011 dice 4,76 m, que es el Suzuki XL-7.
  "suzuki-grand-vitara": [["suv", 2006, 2017, 4500, 1810, 1695, 2640, "Suzuki Vitara"]],
  // "modelo/puertas": el aviso que declara esa cantidad de puertas usa estas filas.
  "suzuki-grand-vitara/3": [["suv", 2006, 2017, 3978, 1810, 1695, 2440, "Suzuki Vitara"]],
};

/** Modelos que Wikipedia archiva bajo otro: el artículo es ése y la carrocería elige las medidas. */
const FILED_UNDER: Record<string, { title: string; from: number }> = {
  "chery-tiggo-2": { title: "Chery Tiggo 3x", from: 2016 }, // la ficha es la del Tiggo 3 (4,39 x 1,71 m)
  "chevrolet-onix-plus": { title: "Chevrolet Onix", from: 2019 },
  "hyundai-hb20s": { title: "Hyundai HB20", from: 2012 },
  "renault-oroch": { title: "Renault Duster Oroch", from: 2015 },
};

interface CatalogRow { marketSlug: string; brand: string; model: string; year: number; body: { type: CarBodyType } | null; dimensions: { lengthMm: number; basis: string } | null }
interface Article { title: string; text: string }

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function wikipedia(params: Record<string, string>): Promise<any> {
  for (let attempt = 1; attempt <= 5; attempt++) {
    const query = new URLSearchParams({ format: "json", formatversion: "2", maxlag: "5", ...params });
    const response = await fetch(`https://en.wikipedia.org/w/api.php?${query}`, { headers: { "User-Agent": UA } });
    if (response.ok) {
      const body: any = await response.json();
      if (!body.error) {
        await pause(400);
        return body;
      }
    }
    await pause(3_000 * attempt);
  }
  throw new Error("Wikipedia no contestó");
}

async function readArticles(titles: readonly string[]): Promise<Map<string, Article>> {
  const articles = new Map<string, Article>();
  for (let i = 0; i < titles.length; i += 20) {
    const batch = titles.slice(i, i + 20);
    const { query } = await wikipedia({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", redirects: "1", titles: batch.join("|") });
    const hops = new Map<string, string>([...(query.normalized ?? []), ...(query.redirects ?? [])].map((hop: any) => [hop.from, hop.to]));
    const pages = new Map<string, any>(query.pages.filter((page: any) => page.revisions).map((page: any) => [page.title, page]));
    for (const asked of batch) {
      let title = asked;
      for (let hop = 0; hop < 4 && hops.has(title); hop++) title = hops.get(title)!;
      const page = pages.get(title);
      if (page) articles.set(asked, { title, text: page.revisions[0].slots.main.content });
    }
  }
  return articles;
}

/** "Mercedes-Benz Clase C" → "Mercedes-Benz C-Class"; "BMW Serie 3" → "BMW 3 Series". */
const englishTitle = (brand: string, model: string): string =>
  `${brand} ${model}`.replace(/Clase ([A-Z]{1,3})\b/i, "$1-Class").replace(/Serie (\d)/i, "$1 Series");

/** El artículo es el del modelo pedido y no uno al que redirige ("Volkswagen Saveiro" → Gol). */
const compact = (text: string): string => text.normalize("NFD").replace(/[^a-z0-9]/gi, "").toLowerCase();
const names = (article: Article, title: string): boolean => compact(article.title).startsWith(compact(title));

/** Los artículos de cada generación, que el del modelo enlaza con {{Main|…}}: "Toyota Corolla (E170)". */
function linkedArticles(article: Article): string[] {
  const titles: string[] = [];
  for (const match of article.text.matchAll(/\{\{\s*(?:main|main article|see also|further)\s*\|([^}]+)\}\}/gi))
    for (const raw of match[1]!.split("|")) {
      const title = raw.replace(/#.*/, "").trim();
      if (title.startsWith(article.title) && title !== article.title) titles.push(title);
    }
  return titles;
}

async function loadCatalog(): Promise<CatalogRow[]> {
  const file = process.argv.find(arg => arg.startsWith("--catalog="))?.slice("--catalog=".length);
  if (file) return JSON.parse(gunzipSync(fs.readFileSync(file)).toString("utf8"));
  const { appConnection } = await import("../../classes/appdb");
  const connection = await appConnection();
  return connection.collection("carcatalog").find({}, { projection: { _id: 0, marketSlug: 1, brand: 1, model: 1, year: 1, body: 1, dimensions: 1 } }).toArray() as unknown as Promise<CatalogRow[]>;
}

/** Los años seguidos con las mismas medidas en una sola fila. */
function rowsFor(generations: readonly InfoboxGeneration[], body: CarBodyType | null): ReferenceRow[] {
  const rows: ReferenceRow[] = [];
  for (let year = FIRST_YEAR; year <= LAST_YEAR; year++) {
    const found = referenceFrom(generations, year, body);
    if (!found) continue;
    const last = rows.at(-1);
    const next: ReferenceRow = [body ?? "*", year, year, found.lengthMm, found.widthMm, found.heightMm, found.wheelbaseMm, found.article];
    if (last && last[2] === year - 1 && last.slice(3).join() === next.slice(3).join()) rows[rows.length - 1] = [last[0], last[1], year, last[3], last[4], last[5], last[6], last[7]];
    else rows.push(next);
  }
  return rows;
}

async function main(): Promise<void> {
  const catalog = await loadCatalog();
  const models = new Map<string, { title: string; rows: CatalogRow[] }>();
  for (const row of catalog) {
    const model = models.get(row.marketSlug) ?? { title: FILED_UNDER[row.marketSlug]?.title ?? englishTitle(row.brand, row.model), rows: [] };
    model.rows.push(row);
    models.set(row.marketSlug, model);
  }
  const wanted = [...models].filter(([slug, model]) => model.rows.length >= MIN_ADVERTS && !EXCLUDED.has(slug)).sort(([a], [b]) => a.localeCompare(b));
  const articles = await readArticles([...new Set(wanted.map(([, model]) => model.title))]);
  const linked = [...new Set([...articles.values()].flatMap(linkedArticles))].filter(title => !articles.has(title));
  const children = await readArticles(linked);

  const lines: string[] = [];
  const print = (slug: string, rows: readonly ReferenceRow[]): string => `  ${JSON.stringify(slug)}: [\n${rows.map(row => `    ${JSON.stringify(row)},\n`).join("")}  ],\n`;
  for (const [slug, model] of wanted) {
    const byHand = Object.entries(BY_HAND).filter(([key]) => key.split("/")[0] === slug);
    if (byHand.length) {
      lines.push(...byHand.map(([key, rows]) => print(key, rows)));
      continue;
    }
    const article = articles.get(model.title);
    if (!article || !names(article, model.title)) continue;
    const pages = new Map([article, ...linkedArticles(article).flatMap(title => children.get(title) ?? articles.get(title) ?? [])].map(page => [page.title, page.text]));
    const generations = [...pages].flatMap(([title, text]) => readGenerations(title, text)).filter(item => item.from >= (FILED_UNDER[slug]?.from ?? 0));
    const bodies = [...new Set(model.rows.map(row => row.body?.type).filter((body): body is CarBodyType => !!body))].sort();
    const rows = [...bodies, null].flatMap(body => rowsFor(generations, body));
    if (!rows.length) continue;
    lines.push(print(slug, rows));

    const off = model.rows.filter(row => {
      const found = row.body && row.dimensions && rows.find(item => item[0] === row.body!.type && item[1] <= row.year && row.year <= item[2]);
      return found && Math.abs(found[3] - row.dimensions!.lengthMm) > found[3] * 0.05;
    });
    if (off.length >= 3) console.log(`revisar ${slug}: ${off.length} de ${model.rows.length} avisos difieren (p. ej. ${off[0]!.year}, ficha ${off[0]!.dimensions!.lengthMm})`);
  }
  const header = `// GENERADO por \`npm run car_reference\` (scripts/oneoff/car_reference.ts) el ${new Date().toISOString().slice(0, 10)}: no editar a mano.\n// Medidas en milímetros por modelo, carrocería y años, del Infobox automobile de en.wikipedia.org.\nimport type { ReferenceRow } from "./reference";\n\n`;
  fs.writeFileSync(OUT, `${header}export const CAR_DIMENSION_REFERENCE: Readonly<Record<string, readonly ReferenceRow[]>> = {\n${lines.join("")}};\n`);
  console.log(`${lines.length} modelos de ${wanted.length} en ${OUT}`);
  process.exit(0);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
