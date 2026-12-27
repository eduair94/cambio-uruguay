// What a sale advert says about renting the home out. Pure: the advert's own words, nothing inferred.
import { neighborhoodFromText } from "../rentals/neighborhoods";
import { flatten } from "../rentals/normalize";
import type { PublicSaleListing } from "../propertysales/types";

type SaleText = Pick<PublicSaleListing, "title" | "description">;
const textOf = (row: SaleText) => `${row.title}\n${row.description}`;

const MONEY = String.raw`(?<currency>u\s?\$\s?[sd]|usd|us\$|\$u|\$)\s?(?<amount>\d{1,3}(?:[.,]\d{3})+|\d{3,6})(?![.,]?\d)`;
/** "alquilado en $ 28.000", "se vende con renta de $ 25.000", "renta actual: $ 24.746 mensuales". */
const RENTED = new RegExp(
  String.raw`\b(?:alquilad[oa](?:\s+(?:hoy|actualmente|en|a|por|de))*|(?:con|genera|obtiene|tiene|percibe)\s+(?:una\s+)?(?:muy\s+)?(?:buena\s+|gran\s+)?renta(?:\s+(?:actual|mensual|de|en|es))*|renta\s+(?:actual|mensual\s+actual)(?:\s+(?:mensual|de|es))*)\s*[:(]?\s*` + MONEY + String.raw`(?!\s*de\s+(?:gastos|gc\b))`, "giu");
/** The garage has its own tenant: "garage alquilado en $ 5.000". */
const ITS_GARAGE = /(?:garaj|garag|cochera)\S*\s+(?:\S+\s+)?$/i;
/** Another time or a wish, in the two words before: not what it pays today. */
const NOT_TODAY = /\b(?:estuvo|estaba|fue|era|ser|puede|podr[ií]a|podr[aá]|potencial|estimad[ao]|posible|promedio|similares?)\s+(?:\S+\s+)?$/i;

/** Monthly rent in dollars that the advert says a tenant pays today; null when it does not say one. */
export function declaredRentUsd(row: SaleText, usdUyu: number): number | null {
  const text = textOf(row);
  for (const { groups, index } of text.matchAll(RENTED)) {
    const before = text.slice(Math.max(0, index - 40), index);
    if (!groups || NOT_TODAY.test(before) || ITS_GARAGE.test(before)) continue;
    const dollars = /[sd]/i.test(groups.currency!), amount = Number(groups.amount!.replace(/[.,]/g, ""));
    const usd = dollars ? amount : amount / usdUyu;
    // Out of these bounds the figure is a price, a year of rent or a typing slip.
    if (usd >= 120 && usd <= 12_000) return usd;
  }
  return null;
}

/** The home cannot be let as it is. The estimate is for one that can. */
const UNFINISHED = /\bestado regular\b|\b(?:a|para|por|sin) terminar(?!\s+(?:de|el contrato))|\breciclar(?:la|lo)\b|\b(?:recicla(?:r|da)|refacciona(?:r|da)) o demoler|\bo demolid[ao]\b|\b(?:necesita|requiere|precisa|incluyendo)\b.{0,25}\b(?:refacci|reparaci|reparar|recicl|reforma|arregl|obras?\b)|\ba demoler\b/i;
const NO_WORK = /\bno\s+(?:necesita|requiere|precisa)\b|\bsin\s+necesidad\s+de\b/i;
export const needsWork = (row: SaleText): boolean =>
  textOf(row).split(/[\n.!;]+/).some(sentence => UNFINISHED.test(sentence) && !NO_WORK.test(sentence));

/** Liveable, and the seller says something is due. */
const DATED = /\bactualizar\b|\b(?:requiere|necesita|precisa)\b.{0,30}\bactualizaci[oó]n|\ba (?:tu|su) gusto\b|\ben transformaci[oó]n\b|\bpotencial de reciclaje\b|\bposibilidades? de reciclaje\b|\bestado habitable\b/i;
export const wantsUpdating = (row: SaleText): boolean => DATED.test(textOf(row));

/** The title places it in a neighbourhood other than the one it is filed under: one of the two is wrong. */
export function namesAnotherPlace(row: Pick<PublicSaleListing, "title" | "department" | "locality" | "neighborhood">): boolean {
  const named = neighborhoodFromText(row.title, row.department);
  if (!named) return false;
  const name = flatten(named.neighborhood);
  return ![row.neighborhood, row.locality].some(own => {
    const filed = flatten(own);
    return !!filed && (filed.includes(name) || name.includes(filed));
  });
}
