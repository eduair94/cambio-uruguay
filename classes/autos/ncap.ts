/**
 * Las estrellas de Latin NCAP de cada auto del directorio (comp aprobado el 3/12/2026).
 *
 * Fuente: el listado público https://www.latinncap.com/es/resultados, una sola página con las ~200
 * tarjetas de ensayo (título, estrellas, año del ensayo, protocolo, nota de VIN o fecha). robots.txt
 * no restringe esas páginas. Sus términos reservan los resultados para usos no comerciales: el dueño
 * del sitio decidió publicar sólo lo mínimo (estrellas, año, título del ensayo y el enlace), nunca
 * porcentajes, textos ni fotos de Latin NCAP. Ver docs/app/AUTOS.md, «Seguridad (Latin NCAP)».
 *
 * El cruce es precisión sobre recall: marca + modelo reducidos a la misma clave de los dos lados, y el
 * año del auto tiene que caer en la generación ensayada. Ante la duda, el aviso queda sin estrellas.
 */
import type { CarListing } from "./types";

export const NCAP_LIST_URL = "https://www.latinncap.com/es/resultados";
export const NCAP_RESULT_URL = "https://www.latinncap.com/es/resultado/";
/** Un listado con menos tarjetas que esto es una página rota, no un catálogo que se achicó. */
export const NCAP_MIN_TESTS = 150;

/** Una tarjeta del listado, tal como se guarda (la clave del modelo se deriva al cruzar). */
export interface NcapTest {
  slug: string;
  title: string;
  brand: string;
  /**
   * La nota única de los protocolos 2020 en adelante. Los de 2010 y 2016 no la tienen: calificaban
   * por separado al ocupante adulto y al niño, y eso va en `adult` / `child`.
   */
  stars: number | null;
  adult: number | null;
  child: number | null;
  year: number;
  /** Año del protocolo ("test--2020"): las estrellas sólo se comparan dentro de un mismo protocolo. */
  protocol: number | null;
  /** "Desde VIN …", "Válido para unidades …": la aclaración de Latin NCAP sobre qué unidades cubre. */
  note: string | null;
}

/** Lo que se publica de un ensayo: estrellas, año, título y enlace. Nada más. */
export interface CarSafetyTest {
  stars: number | null;
  adult: number | null;
  child: number | null;
  year: number;
  protocol: number | null;
  title: string;
  url: string;
  note: string | null;
}

export interface CarSafety {
  /** El ensayo más reciente que aplica; más de uno = versiones distintas del mismo año. */
  current: CarSafetyTest[];
  /** Ensayos anteriores de la misma generación, del más nuevo al más viejo. */
  older: CarSafetyTest[];
  /** Cuándo se leyó el listado de Latin NCAP. */
  readAt: string;
}

const decodeEntities = (text: string): string =>
  text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCharCode(Number(code)),
    )
    .replace(/\s+/g, " ")
    .trim();

/**
 * La página dice `<meta charset="utf-8">` pero el 3/12/2026 servía latin-1 ("Protecci\xf3n"): se
 * intenta utf-8 estricto y, si no es válido, windows-1252.
 */
export function decodeNcapPage(bytes: ArrayBuffer | Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Las tarjetas del listado. Una tarjeta sin estrellas o sin año no se inventa: se descarta. */
export function parseNcapList(html: string, now = new Date()): NcapTest[] {
  const tests: NcapTest[] = [];
  const seen = new Set<string>();
  const card =
    /<a class="resultado-card([^"]*)" href="[^"]*?\/resultado\/([^"/?#]+)">([\s\S]*?)<\/a>/g;
  for (const [, classes, slug, body] of html.matchAll(card)) {
    if (seen.has(slug)) continue;
    const pick = (pattern: RegExp): string | null =>
      pattern.exec(body)?.[1] ?? null;
    const title = decodeEntities(
      pick(/class="resultado-titulo[^"]*">([^<]+)</) ?? "",
    );
    // Sin el dato, null y no 0: Number(null) es 0 y una tarjeta rota publicaría «0 estrellas».
    const rating = (pattern: RegExp): number | null => {
      const text = pick(pattern);
      const value = text === null ? Number.NaN : Number(text);
      return Number.isInteger(value) && value >= 0 && value <= 5 ? value : null;
    };
    const stars = rating(
      /class="resultado-estrellas">\s*<img[^>]*alt="(\d) estrellas?"/,
    );
    const adult =
      stars === null
        ? rating(/calificacion-adulto[\s\S]*?alt="(\d) estrellas?"/)
        : null;
    const child =
      stars === null
        ? rating(/calificacion-nino[\s\S]*?alt="(\d) estrellas?"/)
        : null;
    const year = Number(pick(/TEST\s*<strong>(\d{4})<\/strong>/) ?? Number.NaN);
    const brand = decodeEntities(
      pick(/class="resultado-marca-logo" alt="([^"]+)"/) ?? "",
    );
    const protocol = Number(/test--(\d{4})/.exec(classes)?.[1]);
    const note =
      decodeEntities(pick(/class="resultado-nota">([^<]*)</) ?? "") || null;
    if (
      !title ||
      !brand ||
      (stars === null && (adult === null || child === null))
    )
      continue;
    if (!(year >= 2008 && year <= now.getUTCFullYear() + 1)) continue;
    seen.add(slug);
    tests.push({
      slug,
      title,
      brand,
      stars,
      adult,
      child,
      year,
      protocol: protocol >= 2008 ? protocol : null,
      note,
    });
  }
  return tests;
}

const slugify = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Cómo llama Latin NCAP a la marca → cómo la llama el directorio. */
const BRAND_ALIASES: Record<string, string> = {
  "chery-chirey": "chery",
  "great-wall-motors": "great-wall",
};
export const ncapBrandSlug = (brand: string): string => {
  const slug = slugify(brand);
  return BRAND_ALIASES[slug] ?? slug;
};

/**
 * Palabras que no separan un modelo de otro: la carrocería de la misma línea ("Onix Hatchback",
 * "Yaris Sedan", "yaris-hatch"), la variante de equipamiento ("Polo Track", "Gol Trend"), la
 * motorización híbrida y el número romano de la generación ("Golf VII", "focus-iii"). Un "Cross" o
 * un "Plus" NO están: un Yaris Cross o un Onix Plus son otro auto.
 */
const NOISE = new Set([
  "hatchback",
  "hatch",
  "hb",
  "sedan",
  "track",
  "trend",
  "hybrid",
  "hibrido",
  "ii",
  "iii",
  "iv",
  "v",
  "vi",
  "vii",
  "viii",
]);
const GENERATION = /^(?:nuevo|nueva|new|novo|all new)\s+/i;

const modelKeyOf = (words: string): string =>
  slugify(words.replace(/\b\d\.\d\b/g, " ")) // la cilindrada ("Gol Trend 1.6") no es el modelo
    .split("-")
    .filter((token) => token && !NOISE.has(token))
    .join("-");

/** El modelo de un aviso del directorio, reducido a la misma clave que el título del ensayo. */
export function listingModelKey(
  listing: Pick<CarListing, "marketSlug" | "brandSlug">,
): string {
  let model = listing.marketSlug;
  // Dos veces: hay modelos que repiten la marca ("mazda-mazda-2").
  for (let pass = 0; pass < 2; pass++) {
    if (model.startsWith(`${listing.brandSlug}-`))
      model = model.slice(listing.brandSlug.length + 1);
  }
  return modelKeyOf(model.replace(/-/g, " "));
}

/**
 * La sigla de equipamiento o de puertas al final del nombre no es el modelo: "Corolla XEI",
 * "Cruze LT", "Palio ELX", "207 Compact 5p". Sólo al final y nunca la primera palabra (un Kia EV4
 * o un K4 son su sigla).
 */
function withoutTrim(alternative: string): string {
  const tokens = alternative.trim().split(/\s+/);
  while (
    tokens.length > 1 &&
    /^(?:[A-Z]{2,4}|\d+p|\d\.\d)$/.test(tokens.at(-1)!)
  )
    tokens.pop();
  return tokens.join(" ");
}

/**
 * Las claves de modelo de un título de ensayo, y si marca una generación nueva.
 * "Chevrolet New Onix Plus + 6 Airbags" → { keys: ["onix-plus"], newGeneration: true }
 * "Fiat Argo / Cronos + 2 Airbags"       → { keys: ["argo", "cronos"] }
 * "Toyota Yaris Sedan / Hatchback + …"   → { keys: ["yaris"] }
 */
export function ncapModelKeys(test: Pick<NcapTest, "title" | "brand">): {
  keys: string[];
  newGeneration: boolean;
} {
  let rest = test.title.replace(/\([^)]*\)/g, " ");
  // La marca llega como "Chery / Chirey" en el logo y "Chery - Chirey" en algunos títulos.
  const names = [
    test.brand,
    test.brand.replace(/\s*\/\s*/g, " - "),
    ...test.brand.split("/"),
  ];
  for (const name of names.map((item) => item.trim()).filter(Boolean)) {
    if (rest.toLowerCase().startsWith(`${name.toLowerCase()} `))
      rest = rest.slice(name.length);
  }
  // "+ 6 Airbags", "- NO Airbags" y también "Accent NO Airbags", sin signo.
  rest = rest.replace(/\s*(?:[-+]\s*)?(?:no|\d+)\s+airbags?\b.*$/i, "").trim();
  const newGeneration = GENERATION.test(rest);
  rest = rest.replace(GENERATION, "");
  const keys: string[] = [];
  for (const alternative of rest.split("/")) {
    const key = modelKeyOf(withoutTrim(alternative)) || keys[0];
    if (key && !keys.includes(key)) keys.push(key);
  }
  return { keys, newGeneration };
}

/** Un ensayo apareado con su clave, listo para agrupar. */
interface KeyedTest extends NcapTest {
  newGeneration: boolean;
}
interface Generation {
  tests: KeyedTest[];
  first: number;
  last: number;
}

/**
 * Una generación no abarca ensayos a más de 4 años de su primero, aunque el título no diga "Nuevo":
 * el Polo de 2012 y el de 2017 son dos autos, y el Onix de 2014 y su re-ensayo de 2017, uno solo.
 */
const GENERATION_SPAN = 4;
/** Hasta cuántos años después del último ensayo de la última generación se lo sigue aplicando. */
const LAST_GENERATION_YEARS = 5;

function generationsOf(tests: KeyedTest[]): Generation[] {
  const sorted = [...tests].sort(
    (a, b) => a.year - b.year || a.slug.localeCompare(b.slug),
  );
  const generations: Generation[] = [];
  for (const test of sorted) {
    const current = generations.at(-1);
    const startsNew =
      !current ||
      (test.newGeneration && test.year > current.first) ||
      test.year - current.first > GENERATION_SPAN;
    if (startsNew)
      generations.push({ tests: [test], first: test.year, last: test.year });
    else {
      current.tests.push(test);
      current.last = test.year;
    }
  }
  return generations;
}

/**
 * Qué generación cubre un auto de ese año. La primera cubre desde un año antes de su primer ensayo;
 * el año en que se ensayó una generación nueva no lo cubre ninguna (se vendían las dos).
 */
function generationFor(
  generations: Generation[],
  year: number,
): Generation | null {
  for (const [index, generation] of generations.entries()) {
    const next = generations[index + 1];
    const from = index === 0 ? generation.first - 1 : generation.first + 1;
    const to = next ? next.first - 1 : generation.last + LAST_GENERATION_YEARS;
    if (year >= from && year <= to) return generation;
  }
  return null;
}

const publicTest = (test: NcapTest): CarSafetyTest => ({
  stars: test.stars,
  adult: test.adult,
  child: test.child,
  year: test.year,
  protocol: test.protocol,
  title: test.title,
  url: `${NCAP_RESULT_URL}${test.slug}`,
  note: test.note,
});

/**
 * Desde qué año de fabricación vale un ensayo, cuando Latin NCAP lo acota: "(desde Agosto de 2014)",
 * "(desde 15/01/2018)", o la nota "Desde VIN … y fecha 17 de marzo de 2025". Un VIN sin fecha no dice
 * el año: el ensayo vale para toda su generación.
 */
export function ncapSinceYear(
  test: Pick<NcapTest, "title" | "note">,
): number | null {
  const aside =
    /\(([^)]*desde[^)]*)\)/i.exec(test.title)?.[1] ??
    (/desde/i.test(test.note ?? "") ? test.note : null);
  const year = /\b(20\d{2}|19\d{2})\b/.exec(aside ?? "")?.[1];
  return year ? Number(year) : null;
}

/** Índice marca|modelo → generaciones. */
export function indexNcapTests(
  tests: readonly NcapTest[],
): Map<string, Generation[]> {
  const byKey = new Map<string, KeyedTest[]>();
  for (const test of tests) {
    const { keys, newGeneration } = ncapModelKeys(test);
    const brand = ncapBrandSlug(test.brand);
    for (const key of keys) {
      const id = `${brand}|${key}`;
      byKey.set(id, [...(byKey.get(id) ?? []), { ...test, newGeneration }]);
    }
  }
  return new Map([...byKey].map(([id, group]) => [id, generationsOf(group)]));
}

/** Las estrellas que le corresponden a un auto, o null si no hay un ensayo que le aplique sin dudas. */
export function safetyFor(
  listing: Pick<CarListing, "marketSlug" | "brandSlug" | "year">,
  index: Map<string, Generation[]>,
  readAt: string,
): CarSafety | null {
  const generations = index.get(
    `${listing.brandSlug}|${listingModelKey(listing)}`,
  );
  if (!generations || !Number.isInteger(listing.year)) return null;
  const generation = generationFor(generations, listing.year);
  if (!generation) return null;
  // Un ensayo «desde 15/01/2018» no cubre a un auto de 2015 aunque sea de la misma generación.
  const tests = generation.tests.filter(
    (test) => (ncapSinceYear(test) ?? 0) <= listing.year,
  );
  if (!tests.length) return null;
  const latest = Math.max(...tests.map((test) => test.year));
  // Las versiones del mismo año, de la mejor nota a la peor (la de adulto en los protocolos viejos).
  const score = (test: NcapTest) => test.stars ?? test.adult ?? 0;
  const byStars = (a: NcapTest, b: NcapTest) =>
    score(b) - score(a) || a.slug.localeCompare(b.slug);
  const current = tests
    .filter((test) => test.year === latest)
    .sort(byStars)
    .map(publicTest);
  const older = tests
    .filter((test) => test.year < latest)
    .sort((a, b) => b.year - a.year || byStars(a, b))
    .map(publicTest);
  return { current, older, readAt };
}

export function attachSafety<T extends CarListing>(
  listings: T[],
  snapshot: { tests: readonly NcapTest[]; readAt: string } | null,
): T[] {
  if (!snapshot?.tests.length) return listings;
  const index = indexNcapTests(snapshot.tests);
  return listings.map((listing) => ({
    ...listing,
    safety: safetyFor(listing, index, snapshot.readAt),
  }));
}
