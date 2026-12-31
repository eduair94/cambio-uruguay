// Which adverts of a "local comercial" are a shop somebody can open a business in. Shared by rents and sales.
import { plain } from "../terrenos/text";

/**
 * Something else filed among the shops: a storage room, a shed, an office with no street door, a stall, a plot, a
 * business that is handed over with its stock. "Local y depósito" is a shop with a back room.
 */
const OTHER = /\b(?:galpon(?:es)?|deposi?tos?|box(?:es)?|bauleras?|guarda ?muebles|industrial(?:es)?|oficinas?|consultorios?|coworking|cocheras?|garajes?|garages?|terrenos?|predios?|campos?|chacras?|containers?|contenedor(?:es)?|carritos?|food ?trucks?|stands?|islas?|apartamentos?|aptos?|casas?|edificios?|hotel(?:es)?|habitacion(?:es)?|salas?|estudios?|fondo de comercio|llave|traspaso)\b/;
const SHOP = /\blocal(?:es)?\b|\bsalon(?:es)?\b|\bvidrieras?\b|\bkioscos?\b/;
const NOT_NOW = /^\W*(?:vendid|alquilad|reservad)|\b(?:vendid[oa]|alquilad[oa]|reservad[oa])\W*$|\bpor (?:hora|dia|semana)\b|\bcompartid[oa]s?\b|\btemporada\b/;

export function isShop(title: string): boolean {
  const text = plain(title);
  if (NOT_NOW.test(text)) return false;
  const other = text.search(OTHER), shop = text.search(SHOP);
  return other === -1 || (shop !== -1 && shop < other && !/\b(?:llave|traspaso|fondo de comercio)\b/.test(text));
}
