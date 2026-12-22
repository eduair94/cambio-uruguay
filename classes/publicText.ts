// What a seller writes in a title, before anyone else reads it.
//
// A phone number is the seller's to publish on their own advert, not ours to copy into a directory
// that search engines index. Sellers also write it to dodge the portal's filter —«0️⃣9️⃣4️⃣…»,
// «𝟬𝟵𝟰…», «０９４…»—, which no `\d` rule sees: `plainDigits` turns those back into digits first, so
// every cleaner of the backend catches them with the rules it already had.
import { stripContactLinks, stripPhones } from "./autos/normalize";
import { plainDigits } from "./plainDigits";

/** «… en Pocitos. Whatsapp 099123456» without its number is «… en Pocitos», not «… Whatsapp». */
const CONTACT_WORD = "(?:whats?app|whatsap|wsp|wpp|wp|tel(?:[eé]fono)?|cel(?:ular)?|contacto|llamar(?: al)?|consultas?(?: al)?)";
const NOT_TEXT = "[^\\p{L}\\p{N})\"'!?²+%]";
const DANGLING_CONTACT = new RegExp(`(?:${NOT_TEXT}+${CONTACT_WORD}(?![\\p{L}\\p{N}]))*${NOT_TEXT}*$`, "iu");

/** «(Tel: 2901 2345)» leaves «(Tel: )». */
const EMPTY_CONTACT = new RegExp(`\\(\\s*(?:${CONTACT_WORD}[\\s.:]*)?\\)`, "giu");

/**
 * An advert's title without the phones, e-mails and messaging links its seller wrote in it. A part
 * number of nine or more digits looks like a phone and is kept, unless it is written like a
 * Uruguayan mobile (09… or 598 9…). A title with no contact comes back exactly as it was: the
 * portal's name («iMas.uy») and the seller's punctuation are theirs.
 */
export function publicTitle(title: string): string {
  const original = String(title || "");
  const kept: string[] = [];
  const guarded = plainDigits(original)
    .replace(/(?<![\d+])(?!0?9\d{7}(?!\d)|5980?9\d{7}(?!\d))\d{9,}(?!\d)/g, (match) => `\u0001${kept.push(match) - 1}\u0002`);
  const cleaned = stripPhones(stripContactLinks(guarded));
  if (cleaned === guarded) return original;
  return cleaned
    .replace(/\u0001(\d+)\u0002/g, (_, index: string) => kept[Number(index)]!)
    .replace(EMPTY_CONTACT, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(DANGLING_CONTACT, "")
    .trim();
}
