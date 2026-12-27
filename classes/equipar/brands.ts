// La marca que el título nombra, cuando el aviso no la declara.
//
// Mercado Libre no manda la marca en la tarjeta de búsqueda y Facebook no la pide: el 27/12/2026, 24.875
// de los 28.964 avisos vigentes del directorio no tenían marca, y 276 de ellos eran lavarropas con
// «James» escrito en el título. Sin ella el filtro «Marca» muestra una fracción y ninguna página por
// marca (classes/datapages/families/hogarMarca.ts) puede decir cuántos hay.
//
// Es una lista cerrada, revisada a mano, y no «las marcas que declara algún aviso»: así entraban «Celeste»,
// «Ideal», «Bristol» o «Futura», que en un título son un color, un adjetivo o un modelo. Precisión antes
// que cantidad: dos marcas en el mismo título («repuesto James / Enxuta») o una nombrada como
// compatibilidad («para Samsung», «tipo Nespresso») no dan ninguna.
import { norm } from "./classify";

interface HomeBrand {
  readonly label: string;
  /** Otras formas de escribirla, ya sin tildes ni mayúsculas. */
  readonly aliases?: readonly string[];
  /** También es una palabra común: en un aviso de particular no alcanza. */
  readonly word?: boolean;
}

/** `label` es como se publica; `norm(label)` es la clave que ya usan los avisos que la declaran. */
export const HOME_BRANDS: readonly HomeBrand[] = [
  { label: "Aiwa" },
  { label: "Airway" },
  { label: "Allied" },
  { label: "Ariete" },
  { label: "Ariston" },
  { label: "Atma" },
  { label: "Beko" },
  { label: "BGH" },
  { label: "Black+Decker", aliases: ["black decker", "black and decker", "black & decker"] },
  { label: "Bosch" },
  { label: "Braun" },
  { label: "Brilliant" },
  { label: "Candy" },
  { label: "Cannon" },
  { label: "Consul" },
  { label: "Cuisinart" },
  { label: "Cuori" },
  { label: "Daewoo" },
  { label: "Deerma" },
  { label: "Delonghi", aliases: ["de longhi", "de'longhi"] },
  { label: "Delne" },
  { label: "Dikler" },
  { label: "Divino", word: true },
  { label: "Dohler" },
  { label: "Eldom" },
  { label: "Electrolux" },
  { label: "Enxuta" },
  { label: "Fagor" },
  { label: "Fensa" },
  { label: "Futura", word: true },
  { label: "Goldtech" },
  { label: "Gree" },
  { label: "Greenwind", aliases: ["grenwind", "green wind"] },
  { label: "Hamptons" },
  { label: "Hisense" },
  { label: "Hitachi" },
  { label: "Hogaron" },
  { label: "Home Class" },
  { label: "Imback" },
  { label: "Indurama" },
  { label: "Inducol" },
  { label: "Ingco" },
  { label: "James" },
  { label: "JVC" },
  { label: "Karcher" },
  { label: "Karsten" },
  { label: "Kassel" },
  { label: "KitchenAid", aliases: ["kitchen aid"] },
  { label: "Kiland" },
  { label: "LG" },
  { label: "Liliana" },
  { label: "Mabe" },
  { label: "Magefesa" },
  { label: "Microsonic" },
  { label: "Midea" },
  { label: "Moulinex" },
  { label: "Nespresso" },
  { label: "Ninja", word: true },
  { label: "Noblex" },
  { label: "Orion" },
  { label: "Oster" },
  { label: "Panasonic" },
  { label: "Panavox" },
  { label: "Peabody" },
  { label: "Philco" },
  { label: "Philips" },
  { label: "Punktal" },
  { label: "Richmond House" },
  { label: "Rotel" },
  { label: "Rowenta" },
  { label: "Samsung" },
  { label: "Sansui" },
  { label: "Sanyo" },
  { label: "Sharp" },
  { label: "Siemens" },
  { label: "Sirium" },
  { label: "Smartlife", aliases: ["smart life"] },
  { label: "Sony" },
  { label: "Stanley" },
  { label: "TCL" },
  { label: "Telefunken" },
  { label: "TEM", word: true },
  { label: "Thompson", aliases: ["thomson"] },
  { label: "Top House" },
  { label: "Toshiba" },
  { label: "Tramontina" },
  { label: "Ufesa" },
  { label: "Whirlpool" },
  { label: "Xiaomi" },
  { label: "Xion" },
  { label: "York" },
];

/** `norm` keeps «+», quotes and hyphens; a name in a title is matched without them. */
const words = (text: string): string[] => norm(text).replace(/\bnew york\b/g, " ").split(/[^a-z0-9]+/).filter(Boolean);

/** Every way to write a brand, by its first word: a title looks up its own words, not the whole list. */
const BY_FIRST_WORD = new Map<string, { brand: HomeBrand; rest: string[] }[]>();
for (const brand of HOME_BRANDS)
  for (const name of [brand.label, ...(brand.aliases ?? [])]) {
    const [first, ...rest] = words(name);
    if (!first) continue;
    const list = BY_FIRST_WORD.get(first) ?? [];
    if (!list.length) BY_FIRST_WORD.set(first, list);
    list.push({ brand, rest });
  }

/** Lo que delante de una marca la vuelve compatibilidad o parecido, no quién la hizo. */
const NOT_THE_MAKER = new Set(["para", "p", "compatible", "compatibles", "tipo", "simil", "estilo", "repuesto", "repuestos", "reemplaza"]);

export function homeBrandFromTitle(title: string, privateSeller = false): { brand: string; brandKey: string } | null {
  const text = words(title);
  let found: HomeBrand | null = null;
  for (let at = 0; at < text.length; at += 1) {
    const hit = BY_FIRST_WORD.get(text[at]!)?.find(({ rest }) => rest.every((word, index) => text[at + 1 + index] === word));
    if (!hit || hit.brand === found || (hit.brand.word && privateSeller)) continue;
    if (found) return null;
    // «para Samsung», «compatible con Samsung», «repuesto de Samsung».
    if (NOT_THE_MAKER.has(text[at - 1] ?? "") || NOT_THE_MAKER.has(text[at - 2] ?? "")) return null;
    found = hit.brand;
  }
  return found && { brand: found.label, brandKey: norm(found.label) };
}

/** How a brand is written on a page; null for one that is not in the reviewed list. */
export const homeBrandLabel = (brandKey: string): string | null =>
  HOME_BRANDS.find((brand) => norm(brand.label) === brandKey)?.label ?? null;

const BY_NAME = new Map(HOME_BRANDS.flatMap((brand) => [brand.label, ...(brand.aliases ?? [])].map((name) => [words(name).join(" "), brand] as const)));

/**
 * The advert with its brand settled: the one it declares, or the one its title names. A shop that
 * declares ITSELF as the brand of everything it sells (Divino: a Whirlpool fridge came out «Divino»)
 * is corrected by the title too.
 */
export function withTitleBrand<T extends { title: string; source: string; sellerName: string; brand: string; brandKey: string }>(
  row: T
): T {
  if (row.brandKey && row.brandKey !== norm(row.sellerName)) {
    // A title that names one brand and not the declared one is right 38 times in 39 (27/12/2026):
    // DIMM declares «Futura» for a Brilliant air conditioner.
    const title = new Set(words(row.title));
    const named = words(row.brandKey).every((word) => title.has(word)) ? null : homeBrandFromTitle(row.title, row.source === "facebook");
    if (named && named.brandKey !== row.brandKey) return { ...row, ...named };
    // «Black & Decker» and «Black+Decker» are one brand, with one filter and one page.
    const known = BY_NAME.get(words(row.brandKey).join(" "));
    return known && norm(known.label) !== row.brandKey ? { ...row, brand: known.label, brandKey: norm(known.label) } : row;
  }
  const found = homeBrandFromTitle(row.title, row.source === "facebook");
  return found && found.brandKey !== row.brandKey ? { ...row, ...found } : row;
}
