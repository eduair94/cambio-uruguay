// Brands of lawn mowers and riding mowers sold in Uruguay, and the engine makers adverts name.
//
// Read from the title because MercadoLibre's search results carry no attributes (measured
// 2026-12-04: `attributes: []` on every result) and Marketplace has no brand field. The list is the
// union of ML's own BRAND facet for "tractor cortacesped" / "cortadora de cesped" that day and the
// brands the six stores sell, plus the misspellings sellers actually type ("husvarna", "jhon deere").
// Longest alias first, so "black and decker" wins over a stray "black".
import { norm } from "../equipar/classify";

const BRANDS: ReadonlyArray<readonly [string, readonly string[]]> = [
  ["Husqvarna", ["husqvarna", "husvarna", "husqvarma", "huskvarna", "husquarna"]],
  ["Stihl", ["stihl", "sthil", "stil"]],
  ["John Deere", ["john deere", "jhon deere", "jon deere", "john deer"]],
  ["Cub Cadet", ["cub cadet"]],
  ["Toro", ["toro"]],
  ["MTD", ["mtd"]],
  ["Troy-Bilt", ["troy bilt", "troy-bilt", "troybilt"]],
  ["Craftsman", ["craftsman"]],
  ["Murray", ["murray"]],
  ["Poulan", ["poulan pro", "poulan"]],
  ["Yard Machines", ["yard machines", "yard machine"]],
  ["Stiga", ["stiga"]],
  ["Equus", ["equus"]],
  ["Gamma", ["gamma"]],
  ["Black+Decker", ["black and decker", "black & decker", "black+decker", "black decker", "blackdecker"]],
  ["Bauker", ["bauker"]],
  ["Karson", ["karson"]],
  ["Tramontina", ["tramontina"]],
  ["Forest & Garden", ["forest & garden", "forest and garden", "forest garden"]],
  ["Makita", ["makita"]],
  ["DeWalt", ["dewalt", "de walt"]],
  ["Bosch", ["bosch"]],
  ["Einhell", ["einhell"]],
  ["Hyundai", ["hyundai"]],
  ["Lusqtoff", ["lusqtoff"]],
  ["Daewoo", ["daewoo"]],
  ["Niwa", ["niwa"]],
  ["Total", ["total tools"]],
  ["Worx", ["worx"]],
  ["Greenworks", ["greenworks", "green works"]],
  ["Ryobi", ["ryobi"]],
  ["Ergo", ["ergo"]],
  ["Stark Pro", ["stark pro", "starkpro"]],
  ["Kroser", ["kroser"]],
  ["Dowen Pagio", ["dowen pagio", "dowen"]],
  ["Gladiator", ["gladiator"]],
  ["Ingco", ["ingco"]],
  ["Truper", ["truper"]],
  ["Wadfow", ["wadfow"]],
  ["Philco", ["philco"]],
  ["Hessen", ["hessen"]],
  ["Barovo", ["barovo"]],
  ["Honda", ["honda"]],
  ["Briggs & Stratton", ["briggs & stratton", "briggs and stratton", "briggs stratton"]],
  ["Kawasaki", ["kawasaki"]],
  ["Al-Ko", ["al-ko", "alko", "al ko"]],
  ["Oleo-Mac", ["oleo-mac", "oleo mac", "oleomac"]],
  ["Efco", ["efco"]],
  ["Shimura", ["shimura"]],
  ["Ferrari", ["ferrari"]],
  ["Garden Weasel", ["garden weasel"]],
  ["Mastercut", ["mastercut"]],
  ["Nakayama", ["nakayama"]],
  ["Xiaomi", ["xiaomi"]],
  ["Segway", ["segway", "navimow"]],
  ["Worx Landroid", ["landroid"]],
  ["Gardena", ["gardena"]],
  ["Kärcher", ["karcher"]],
  ["Vonder", ["vonder"]],
];

/** Engine makers, which a buyer filters on independently of who assembled the mower. */
const ENGINES: ReadonlyArray<readonly [string, RegExp]> = [
  // `norm` turns "&" into a space, so "B&S" arrives as "b s".
  ["Briggs & Stratton", /\b(briggs|stratton|b y s|motor b s)\b|\bb s motor\b/],
  ["Honda", /\bhonda\b/],
  ["Kawasaki", /\bkawasaki\b/],
  ["Kohler", /\bkohler\b/],
  ["Loncin", /\bloncin\b/],
  ["Husqvarna", /\bmotor husqvarna\b/],
  ["Yamaha", /\byamaha\b/],
];

const ALIASES: ReadonlyArray<{ label: string; pattern: RegExp; length: number }> = BRANDS.flatMap(
  ([label, aliases]) =>
    aliases.map((alias) => ({
      label,
      length: alias.length,
      pattern: new RegExp(`(^|[^a-z0-9])${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z0-9])`),
    }))
).sort((a, b) => b.length - a.length);

/**
 * The mower's brand named in the title, or "". Engine makers (Honda, Briggs, Kawasaki) only count as
 * the brand when nothing else is named: "Cortadora Gamma motor Briggs" is a Gamma.
 */
export function brandFromTitle(title: string): string {
  const t = norm(title);
  const engineOnly = new Set(["Honda", "Briggs & Stratton", "Kawasaki"]);
  let engine = "";
  for (const alias of ALIASES) {
    if (!alias.pattern.test(t)) continue;
    if (engineOnly.has(alias.label)) {
      engine ||= alias.label;
      continue;
    }
    return alias.label;
  }
  return engine;
}

export function engineBrandFromText(normalised: string): string | null {
  for (const [label, pattern] of ENGINES) if (pattern.test(normalised)) return label;
  return null;
}
