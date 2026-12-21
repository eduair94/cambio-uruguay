// Cuánto salen los repuestos de cada modelo: seis piezas buscadas en Mercado Libre Uruguay, una por
// categoría, para el asesor de compra (/que-auto-comprar-uruguay).
//
// No es `IS_A_PART` de priceSanity.ts —eso saca repuestos publicados como autos—: acá el repuesto es
// el dato. Las seis piezas resumen lo que cuesta mantener un auto (pastillas, filtro, amortiguador,
// embrague, distribución) y lo que cuesta un golpe chico (la óptica delantera).
//
// DOS REGLAS QUE SALIERON DE MIRAR TÍTULOS REALES (2026-09-24):
//  * El modelo va como PALABRA ENTERA y con todas sus palabras. "Amortiguador Peugeot 2008" apareció
//    buscando 208, y "Pastilla Freno Citroen C4 06-" buscando C4 Cactus: son otros autos.
//  * Un nombre de tres letras o menos exige la marca. "Up" es también "Pick Up", y "Ka", "C3" o
//    "208" sueltos no alcanzan para saber de qué auto habla un título.
//
// El índice compara cada pieza contra la mediana de TODOS los modelos y promedia las razones
// (media geométrica). Nunca se suma una canasta a la que le faltan piezas: un total baja por
// faltarle ítems, que es la lección de la canasta del súper (docs/app/PRECIOS.md).
import { fold } from "./normalize";
import { quantile } from "./stats";
import type { PublicCarAdvisorParts, PublicCarPartKey, PublicCarPartPrice } from "./publicTypes";

/** Cómo se lo muestra a la persona: lo que cuesta un golpe, una rotura grande o el uso. */
export type CarPartGroup = "choque" | "mecanica" | "mantenimiento";

export interface CarPart {
  key: PublicCarPartKey;
  group: CarPartGroup;
  label: string;
  /** Categoría de Mercado Libre Uruguay, verificada contra el puente el 2026-09-24. */
  category: string;
  /** Las palabras que van antes de marca y modelo en la búsqueda. */
  query: string;
  /** El precio es por unidad: un par, un kit o un juego no se compara. */
  perUnit: boolean;
  /** Es la pieza delantera: la trasera es otra pieza con otro precio. */
  front: boolean;
  /**
   * Lo que el título tiene que decir para ser ESTA pieza, todo a la vez, sobre el texto sin acentos.
   * La categoría sola no alcanza: si el puente no la aplica, un filtro de aire del Onix se cotizaría
   * como filtro de aceite, y una correa suelta como el kit de distribución.
   */
  mustSay: readonly RegExp[];
  /** Lo que la hace otra pieza: discos con pastillas, un faro auxiliar, la bomba del embrague. */
  mustNotSay?: RegExp;
}

/** La raíz de repuestos y accesorios: ver el comentario de las piezas de choque y mecánica. */
export const ROOT = "MLU5725";
/** Lo que se llama "paragolpe" sin ser el paragolpe: sus guías, soportes, molduras y rejillas. */
const BUMPER_PIECE =
  /\b(soportes?|guias?|molduras?|rejillas?|caretas?|spoilers?|punteras?|fijacion|grampas?|clips?|tornillos?|refuerzos?|alma|absorbedor|sensor(es)?|tapas?|ganchos?|regaton|bigotes?|estribos?|protector(es)?|cubre|faldones?|labios?|deflector(es)?|tapones?)\b/;

export const CAR_PARTS: readonly CarPart[] = [
  {
    key: "pastillas", label: "Pastillas de freno delanteras", category: "MLU62414", query: "pastillas freno", perUnit: false, front: true, group: "mantenimiento",
    mustSay: [/\b(pastillas?|patin(es)?)\b/], mustNotSay: /\bdiscos?\b/,
  },
  {
    key: "filtro_aceite", label: "Filtro de aceite", category: "MLU164783", query: "filtro aceite", perUnit: false, front: false, group: "mantenimiento",
    mustSay: [/\bfiltros?\b/, /\baceite\b/], mustNotSay: /\b(aire|combustible|nafta|polen|habitaculo)\b/,
  },
  {
    key: "amortiguador", label: "Amortiguador delantero", category: "MLU164832", query: "amortiguador delantero", perUnit: true, front: true, group: "mantenimiento",
    mustSay: [/\bamortiguador(es)?\b/],
  },
  {
    key: "embrague", label: "Kit de embrague", category: "MLU164977", query: "kit embrague", perUnit: false, front: false, group: "mantenimiento",
    // "Embregue" está escrito así en avisos reales.
    mustSay: [/\b(embrague|embregue|clutch)\b/], mustNotSay: /\b(cilindro|bomba|cable|horquilla|pedal)\b/,
  },
  {
    key: "distribucion", label: "Kit de distribución", category: "MLU164771", query: "kit distribucion", perUnit: false, front: false, group: "mantenimiento",
    mustSay: [/\b(kit|juego)\b/, /\bdistribucion\b/],
  },
  {
    key: "optica", label: "Óptica delantera", category: "MLU442928", query: "farol delantero", perUnit: true, front: true, group: "choque",
    mustSay: [/optic|\bfar(o|ol|os|oles)\b/], mustNotSay: /\b(auxiliar(es)?|neblineros?|antinieblas?)\b/,
  },
  // Las piezas de choque y de mecánica (2026-12-21). Mercado Libre reparte una misma pieza entre
  // varias categorías hoja (el paragolpe delantero vive en MLU46175 y en MLU412402, el guardabarros en
  // MLU164805 y en MLU459239, este último bajo "Accesorios"), así que se buscan en la raíz
  // "Accesorios para Vehículos" y lo que decide es el título. El parabrisas se midió y NO está:
  // "parabrisas onix" devuelve escobillas, depósitos y brazos y ni un vidrio (se vende en vidrierías),
  // así que contarlo pondría "difícil" a casi todos los autos por un dato que Mercado Libre no tiene.
  {
    key: "paragolpe_delantero", label: "Paragolpe delantero", category: ROOT, query: "paragolpe delantero", perUnit: false, front: true, group: "choque",
    mustSay: [/\bparagolpes?\b/], mustNotSay: BUMPER_PIECE,
  },
  {
    key: "paragolpe_trasero", label: "Paragolpe trasero", category: ROOT, query: "paragolpe trasero", perUnit: false, front: false, group: "choque",
    mustSay: [/\bparagolpes?\b/, /\btras(ero|era)?\b|\btras\./], mustNotSay: BUMPER_PIECE,
  },
  {
    // En Uruguay el capot se publica también como "espolón".
    key: "capot", label: "Capot", category: ROOT, query: "capot", perUnit: false, front: false, group: "choque",
    mustSay: [/\b(capot|capo|espolon)\b/],
    mustNotSay: /\b(traba|cable|bisagras?|amortiguador(es)?|cerradura|burlete|aislante|manija|varilla|soporte|vinilos?|calcos?|franjas?|emblema|insignia|logo|piston(es)?)\b/,
  },
  {
    key: "guardabarros", label: "Guardabarros delantero", category: ROOT, query: "guardabarro delantero", perUnit: true, front: true, group: "choque",
    mustSay: [/\bguardabarros?\b/],
    mustNotSay: /\b(buches?|plasticos?|interior(es)?|cubre|moldura|zocalos?|alerones?|giros?|luz|faro|guias?|soportes?|tornillos?|traba)\b/,
  },
  {
    key: "espejo", label: "Espejo exterior", category: ROOT, query: "espejo exterior", perUnit: true, front: false, group: "choque",
    mustSay: [/\bespejos?\b/],
    mustNotSay: /\b(lunas?|vidrios?|carcasas?|tapas?|cubre|interior(es)?|motor|perilla|camara)\b/,
  },
  {
    key: "tapa_cilindro", label: "Tapa de cilindro", category: ROOT, query: "tapa de cilindro", perUnit: false, front: false, group: "mecanica",
    mustSay: [/\btapa\b/, /\bcilindros?\b/],
    mustNotSay: /\b(juntas?|empaquetaduras?|tornillos?|bulones?|esparragos?|reten(es)?|valvulas?\s+(de\s+)?admision|tapa\s+de\s+valvulas?|tapa\s+valvulas?|tapa\s+de\s+balancines|sensor|guias?|botador(es)?)\b/,
  },
  {
    key: "radiador", label: "Radiador", category: ROOT, query: "radiador motor", perUnit: false, front: false, group: "mecanica",
    mustSay: [/\bradiador\b/],
    mustNotSay: /\b(tapa|tapon|electro\s*ventilador|electroventilador|ventilador(es)?|forro|mangueras?|cano|deposito|vaso|termostato|calefaccion|calefactor|soporte|sensor|bulbo|aceite|intercooler|aire acondicionado|condensador|limpiador|aditivo|refrigerante)\b/,
  },
  {
    key: "alternador", label: "Alternador", category: ROOT, query: "alternador", perUnit: false, front: false, group: "mecanica",
    mustSay: [/\balternador\b/],
    mustNotSay: /\b(regulador|polea|correas?|ruleman(es)?|tensor|escobillas?|carbones?|rectificador|diodos?|bobinado|estator|rotor|inducido|soporte|ficha|tapa|buje)\b/,
  },
  {
    key: "arranque", label: "Motor de arranque", category: ROOT, query: "motor de arranque", perUnit: false, front: false, group: "mecanica",
    // «Arranque Ford Ecosport …» sin «motor» también es el motor de arranque (muestra del 21/12/2026);
    // lo que no lo es se va por nombre.
    mustSay: [/\barranque\b/],
    // Lo de la llave tampoco: «conmutador / contacto / cilindro de arranque» le ponía a la Montana un motor
    // de arranque de $ 581 (producción, 21/12/2026).
    mustNotSay: /\b(bendix|automatico|solenoide|rele|relay|escobillas?|carbones?|bujes?|inducido|tapa|soporte|llave|boton|pulsador|tambor|interruptor|chicote|cables?|reparacion|kit\s+reparacion|conmutador|contacto|cilindro|ignicion|zocalo)\b/,
  },
  {
    key: "bomba_agua", label: "Bomba de agua", category: ROOT, query: "bomba de agua", perUnit: false, front: false, group: "mecanica",
    mustSay: [/\bbomba\b/, /\bagua\b/],
    mustNotSay: /\b(parabrisas?|limpia|lava|sapito|correas?|juntas?|poleas?|tensor|kit\s+distribucion|distribucion|tornillos?|termostato|manguera)\b/,
  },
];

/** Los grupos que ve la persona; el índice de siempre sigue con las seis piezas originales. */
export const CAR_PART_GROUPS: Record<CarPartGroup, readonly PublicCarPartKey[]> = {
  choque: ["paragolpe_delantero", "paragolpe_trasero", "capot", "guardabarros", "espejo", "optica"],
  mecanica: ["tapa_cilindro", "radiador", "alternador", "arranque", "bomba_agua"],
  mantenimiento: ["pastillas", "filtro_aceite", "amortiguador", "embrague", "distribucion"],
};

/**
 * Las seis piezas del índice de repuestos publicado desde 2026-09-24. El costo mensual, la oferta de
 * automotora y el comparador dependen de él: las piezas nuevas no lo mueven.
 */
export const LEGACY_PART_KEYS: readonly PublicCarPartKey[] = ["pastillas", "filtro_aceite", "amortiguador", "embrague", "distribucion", "optica"];

/** Un modelo necesita esto para que una pieza tenga precio. */
export const PART_MIN_OFFERS = 3;
/** Y la pieza necesita esto para entrar al índice: la base de una razón no puede ser anécdota. */
export const PART_BASELINE_MIN_MODELS = 5;
/** Un solo vendedor no es un mercado: su precio es su lista, no la de la pieza. */
export const PART_MIN_SELLERS = 2;
/** Piezas con precio que hacen falta para dar un índice. */
export const PART_INDEX_MIN_PARTS = 3;

// La cilindrada no es el modelo: "Mazda 6 2.3" partido en palabras daría un "3" que no está.
const words = (text: string): string[] =>
  fold(text).replace(/\b\d+[.,]\d+\b/g, " ").split(/[^a-z0-9]+/).filter(Boolean);

/** Las palabras del título y cada par y trío pegado: "Rav 4" también es "rav4", "T Cross" es "tcross". */
function titleForms(text: string): Set<string> {
  const list = words(text);
  const forms = new Set(list);
  for (let index = 0; index < list.length; index++) {
    if (index + 1 < list.length) forms.add(list[index]! + list[index + 1]!);
    if (index + 2 < list.length) forms.add(list[index]! + list[index + 1]! + list[index + 2]!);
  }
  return forms;
}

/** Palabras que describen la carrocería o la edición y no el modelo. */
const GENERIC = new Set(["new", "nuevo", "nueva", "sedan", "hatch", "hatchback", "cabina", "doble", "simple", "cd", "cs", "4x4", "4x2", "pick", "up"]);

const BRAND_ALIASES: Record<string, string[]> = {
  volkswagen: ["volkswagen", "vw", "volks"],
  chevrolet: ["chevrolet", "gm", "chevy"],
  "mercedes-benz": ["mercedes", "benz", "mb"],
  mercedes: ["mercedes", "benz", "mb"],
};

export interface PartsModelTokens {
  model: string[];
  brand: string[];
  /**
   * Los otros modelos de la marca que contienen todas las palabras de este y alguna más: un título
   * que nombra "C4 Cactus" no habla del C4, y uno que nombra "Onix Plus" no habla del Onix.
   */
  siblings: string[][];
}

const distinctiveWords = (model: string): string[] => {
  const all = words(model);
  // "Up!" es la palabra entera del modelo: ahí "up" no es genérica.
  const distinctive = all.filter(word => !GENERIC.has(word));
  return distinctive.length ? distinctive : all;
};

export function partsModelTokens(brand: string, model: string, siblings: readonly string[] = []): PartsModelTokens {
  const own = distinctiveWords(model);
  const brandKey = fold(brand).trim().replace(/\s+/g, "-");
  return {
    model: own,
    brand: BRAND_ALIASES[brandKey] ?? words(brand),
    siblings: siblings
      .map(distinctiveWords)
      .filter(other => other.length > own.length && own.every(word => other.includes(word))),
  };
}

const REAR = /\btras(era|eras|ero|eros)?\b/;
const SET = /\b(par|pares|x2|kit|juego|jgo|set)\b|\bx 2\b/;
const USED = /\busad[oa]s?\b/;

export function partTitleMatches(
  title: string,
  tokens: PartsModelTokens,
  part: Pick<CarPart, "perUnit" | "front" | "mustSay" | "mustNotSay">,
): boolean {
  const folded = fold(title);
  const present = titleForms(title);
  if (!tokens.model.length) return false;
  const joined = tokens.model.join("");
  if (!tokens.model.every(word => present.has(word)) && !present.has(joined)) return false;
  if (joined.length <= 3 && !tokens.brand.some(word => present.has(word))) return false;
  if (tokens.siblings.some(other => other.every(word => present.has(word)))) return false;
  if (!part.mustSay.every(pattern => pattern.test(folded))) return false;
  if (part.mustNotSay?.test(folded)) return false;
  if (part.front && REAR.test(folded)) return false;
  if (part.perUnit && SET.test(folded)) return false;
  if (USED.test(folded)) return false;
  return true;
}

export interface CarPartSummary {
  median: number;
  p25: number;
  p75: number;
  offers: number;
  sellers: number;
}

export function summarizePart(prices: readonly number[], sellers: readonly string[]): CarPartSummary | null {
  const usable = prices.filter(price => Number.isFinite(price) && price > 0);
  if (usable.length < PART_MIN_OFFERS || new Set(sellers).size < PART_MIN_SELLERS) return null;
  return {
    median: Math.round(quantile(usable, 0.5)),
    p25: Math.round(quantile(usable, 0.25)),
    p75: Math.round(quantile(usable, 0.75)),
    offers: usable.length,
    sellers: new Set(sellers).size,
  };
}

/** Una oferta que pasó las reglas de la pieza y del modelo, con los años que declara su título. */
export interface CarPartOffer {
  uyu: number;
  seller: string;
  from: number | null;
  to: number | null;
  /** El título declaró años: sin años, la oferta vale para cualquier año del modelo. */
  years: boolean;
}

/**
 * Una búsqueda que contestó bien: `total` es lo que Mercado Libre dice que hay, `read` lo que trajo
 * la página (50 como mucho). Con `total > read` la página está cortada y no ver una pieza para un
 * año no prueba que no exista (./repuestosGrade.ts).
 */
export interface CarPartRead {
  key: PublicCarPartKey;
  /** Lo que Mercado Libre dice que hay; null si la página no lo dijo (entonces nunca es "no se encontró"). */
  total: number | null;
  read: number;
  offers: CarPartOffer[];
}

/** Lo que el relevamiento guarda por modelo (APP DB `carpartsprices`, privada). */
export interface CarPartsRecord {
  marketSlug: string;
  brand: string;
  model: string;
  readAt: string;
  parts: Array<{ key: PublicCarPartKey } & CarPartSummary>;
  /** Desde 2026-12-21: las ofertas crudas por pieza. Sin esto, el registro es de la versión 1. */
  version?: 2;
  reads?: CarPartRead[];
  /** La revisión de los filtros de títulos con que se leyó (`PARTS_FILTER_REV`); sin ella, la anterior a la 1. */
  filterRev?: number;
}

const ORDER = new Map(CAR_PARTS.map((part, index) => [part.key, index]));
const byOrder = <T extends { key: PublicCarPartKey }>(a: T, b: T): number => (ORDER.get(a.key) ?? 0) - (ORDER.get(b.key) ?? 0);

export function partsIndex(allRecords: readonly CarPartsRecord[]): { baseline: PublicCarPartPrice[]; byModel: Map<string, PublicCarAdvisorParts> } {
  // Sólo las seis de siempre: el índice no se mueve porque el relevamiento sume piezas.
  const legacy = new Set(LEGACY_PART_KEYS);
  const records = allRecords.map(record => ({ ...record, parts: record.parts.filter(part => legacy.has(part.key)) }));
  const medians = new Map<PublicCarPartKey, number[]>();
  const offers = new Map<PublicCarPartKey, number>();
  for (const record of records) {
    for (const part of record.parts) {
      medians.set(part.key, [...(medians.get(part.key) ?? []), part.median]);
      offers.set(part.key, (offers.get(part.key) ?? 0) + part.offers);
    }
  }
  const baseline: PublicCarPartPrice[] = [...medians.entries()]
    .filter(([, values]) => values.length >= PART_BASELINE_MIN_MODELS)
    .map(([key, values]) => ({ key, median: Math.round(quantile(values, 0.5)), offers: offers.get(key) ?? 0 }))
    .sort(byOrder);
  const base = new Map(baseline.map(item => [item.key, item.median]));

  const byModel = new Map<string, PublicCarAdvisorParts>();
  for (const record of records) {
    const ratios = record.parts
      .filter(part => (base.get(part.key) ?? 0) > 0)
      .map(part => part.median / base.get(part.key)!);
    const index = ratios.length >= PART_INDEX_MIN_PARTS
      ? Math.round(Math.exp(ratios.reduce((sum, ratio) => sum + Math.log(ratio), 0) / ratios.length) * 1000) / 1000
      : null;
    byModel.set(record.marketSlug, {
      readAt: record.readAt,
      index,
      offers: record.parts.reduce((sum, part) => sum + part.offers, 0),
      parts: record.parts.map(part => ({ key: part.key, median: part.median, offers: part.offers })).sort(byOrder),
    });
  }
  return { baseline, byModel };
}
