// Las tres listas oficiales, y nada más:
//
// 1. Habilitados (MSP): el comunicado enlaza un PDF por edición. La vigente es la de fecha más nueva; las
//    anteriores que traen el departamento sirven para saber quién estuvo y ya no está.
// 2. Certificado social (MIDES): una página por departamento, con una tabla.
// 3. Certificado de registro (MSP): la planilla de datos abiertos, de julio de 2024. El MSP no la actualizó.
import * as cheerio from "cheerio";
import { parseCsv } from "../computadoras/sources/catalogs";
import { licensedRows, pdfCells } from "./pdf";
import { departmentNamed, orNull, phonesOf, tidyName } from "./text";
import type { LicensedEdition, ListedHome } from "./types";

const GUB = "https://www.gub.uy";
export const MSP_LISTS_URL = `${GUB}/ministerio-salud-publica/comunicacion/comunicados/listado-residenciales-habilitados-certificados-msp-alojan-personas-mayores`;
export const MIDES_LIST_URL = `${GUB}/ministerio-desarrollo-social/etiqueta/otros/establecimientos-larga-estadia-para-personas-mayores-certificado-social`;
const OPEN_DATA = "https://catalogodatos.gub.uy/dataset/c6073df1-cd1f-4f72-b123-6293a8336b94/resource";
export const REGISTRY_CSV_URL = `${OPEN_DATA}/360eab08-76d5-4ce2-926d-98f620c5259f/download/elepem-certificados-por-el-msp.csv`;
export const LICENSED_CSV_URL = `${OPEN_DATA}/5f2eda06-f0ff-4490-b4fb-8e65c1fc2628/download/elepem-habilitados-por-el-msp.csv`;
/** La fecha de publicación que declaran las dos planillas de datos abiertos. */
export const OPEN_DATA_MONTH = "2024-07";

export type Read = (url: string) => Promise<Uint8Array>;

/** Con dos reintentos: gub.uy corta conexiones sueltas y el job corre una vez por semana. */
export const readUrl: Read = async url => {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "cambio-uruguay/1.0 (+https://cambio-uruguay.com)" },
        signal: AbortSignal.timeout(45_000),
      });
      if (!response.ok) throw new Error(`${response.status} en ${url}`);
      return new Uint8Array(await response.arrayBuffer());
    } catch (error) {
      if (attempt >= 2) throw error;
      await new Promise(resolve => setTimeout(resolve, 5_000 * (attempt + 1)));
    }
  }
};
const text = (data: Uint8Array): string => new TextDecoder().decode(data);

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];
/** «Establecimientos habilitados a junio 2026» → 2026-06. */
export function editionMonth(label: string): string | null {
  const words = label.toLowerCase().replace("septiembre", "setiembre");
  const month = MONTHS.findIndex(name => words.includes(name));
  const year = /\b20\d\d\b/.exec(words)?.[0];
  return month >= 0 && year ? `${year}-${String(month + 1).padStart(2, "0")}` : null;
}

export function licensedPdfs(html: string): Array<{ month: string; url: string }> {
  const $ = cheerio.load(html);
  return $("a[href*='.pdf']")
    .map((_, link) => {
      const label = $(link).attr("aria-label") ?? $(link).text();
      const month = /habilitados/i.test(label) ? editionMonth(label) : null;
      return month ? { month, url: new URL($(link).attr("href")!, GUB).href } : null;
    })
    .get()
    .sort((a, b) => b.month.localeCompare(a.month));
}

export function midesRows(html: string, department: string): ListedHome[] {
  const $ = cheerio.load(html);
  return $("table tbody tr")
    .map((_, row) => {
      const cell = (title: RegExp): string | null =>
        orNull($(row).find("td").filter((__, td) => title.test($(td).attr("data-title") ?? "")).first().text().replace(/\u00a0/g, " "));
      const name = cell(/^nombre/i);
      if (!name) return null;
      const number = cell(/puerta/i);
      return {
        name: tidyName(name),
        department,
        locality: cell(/^localidad/i),
        address: [cell(/^calle/i), number].filter(Boolean).join(" ") || null,
        phones: phonesOf(cell(/^tel/i)),
        places: null,
        year: null,
      };
    })
    .get();
}

export function openDataRows(csv: string): ListedHome[] {
  const [head, ...rows] = parseCsv(csv.replace(/^\uFEFF/, ""));
  const at = (name: string): number => head.findIndex(column => column.trim().toLowerCase().startsWith(name));
  const columns = {
    name: at("nombre"), department: at("departamento"), locality: at("localidad"), address: at("direcc"), phone: at("tel"),
    places: at("numero de plazas"), year: head.findIndex(column => column.trim().toLowerCase() === "año"),
  };
  return rows.flatMap(row => {
    const department = departmentNamed(row[columns.department] ?? "");
    const name = orNull(row[columns.name]);
    if (!department || !name) return [];
    const places = columns.places < 0 ? NaN : parseFloat((row[columns.places] ?? "").replace(",", "."));
    const year = columns.year < 0 ? NaN : Number(row[columns.year]);
    return [{
      name: tidyName(name), department, locality: orNull(row[columns.locality]), address: orNull(row[columns.address]),
      phones: phonesOf(orNull(row[columns.phone])), places: places > 0 ? Math.round(places) : null, year: year > 2000 ? year : null,
    }];
  });
}

export interface OfficialLists {
  /** De la más nueva a la más vieja; la primera es la vigente. */
  licensed: LicensedEdition[];
  licensedUrl: string;
  social: ListedHome[];
  /** Día que declara la página del MIDES (AAAA-MM-DD). */
  socialDate: string;
  registry: ListedHome[];
}

export async function readOfficialLists(read: Read = readUrl): Promise<OfficialLists> {
  const [mspHtml, midesHtml, registryCsv, licensedCsv] = await Promise.all(
    [MSP_LISTS_URL, MIDES_LIST_URL, REGISTRY_CSV_URL, LICENSED_CSV_URL].map(url => read(url).then(text))
  );
  const pdfs = licensedPdfs(mspHtml);
  if (!pdfs.length) throw new Error("el comunicado del MSP ya no enlaza ninguna lista de habilitados");
  const editions: LicensedEdition[] = [];
  for (const { month, url } of pdfs) {
    if (month <= OPEN_DATA_MONTH) continue;
    const homes = licensedRows(await pdfCells(await read(url)));
    // Una edición vieja sin la columna del departamento no sirve de historial; la vigente, sin ella, es una falla.
    if (homes) editions.push({ month, homes });
    else if (month === pdfs[0].month) throw new Error(`la lista vigente (${month}) cambió de columnas`);
  }
  editions.push({ month: OPEN_DATA_MONTH, homes: openDataRows(licensedCsv) });

  const $ = cheerio.load(midesHtml);
  const departments = $("a[href*='certificado-social']")
    .map((_, link) => {
      const department = departmentNamed($(link).text());
      return department ? { department, url: new URL($(link).attr("href")!, GUB).href } : null;
    })
    .get();
  if (departments.length < 10) throw new Error(`la página del MIDES enlaza ${departments.length} departamentos`);
  const social = await Promise.all(departments.map(async ({ department, url }) => midesRows(text(await read(url)), department)));
  const socialDay = /(\d{2})\/(\d{2})\/(20\d{2})/.exec($("main, body").first().text());
  if (!socialDay) throw new Error("la página del MIDES no dice su fecha");

  return {
    licensed: editions,
    licensedUrl: pdfs[0].url,
    social: social.flat(),
    socialDate: `${socialDay[3]}-${socialDay[2]}-${socialDay[1]}`,
    registry: openDataRows(registryCsv),
  };
}
