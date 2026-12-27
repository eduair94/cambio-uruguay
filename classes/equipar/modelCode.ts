// The model code a shop writes in a title («Lavarropas James LR-1006 G7 Inverter» → `lr1006 g7`), so the
// same product in several shops can be put side by side. Each shop writes it its own way («Lr 1006»,
// «LR-1006», «WMT680»), and the catalogue's own key (catalog.ts) takes the whole title, so on 2026-12-27
// no washing machine had two sellers under it.
//
// Precision over recall: a title without a clear code has none, and measures («50L», «1800W», «4K») are
// never one. Over 7.768 new adverts with a brand that day, 2.387 had a code and 409 models had two or
// more sellers.
import { norm } from "./classify";

/** Letters that go before a number without being the start of a code. */
const NOT_A_CODE = new Set(
  ("btu kg lt lts inv inverter mod modelo de cm mm hz rpm hdmi hdr usb led smart clase color x con hasta frio litro litros " +
    "pulgadas watt watts w v serie cap capacidad ml gas r tv para sin por ref cod dimm xl set pack kit mas los las del uso " +
    "plus full new mini max pro home aire dual tipo mesa silla acero inox negro negra blanco blanca gris ip ipx wifi ai ia dynamic")
    .split(" ")
);

export function modelCode(title: string, brand: string): string | null {
  const own = new Set(norm(brand).split(/[^a-z0-9]+/));
  const words = norm(title)
    .split(/[^a-z0-9]+/)
    .filter((word) => word && !own.has(word));
  for (let at = 0; at < words.length; at += 1) {
    const word = words[at]!;
    const next = words[at + 1] ?? "";
    const joined = /^([a-z]{1,7})(\d{2,5})[a-z0-9]*$/.exec(word);
    let code = "";
    let after = at + 1;
    if (joined && !NOT_A_CODE.has(joined[1]!) && (joined[1]!.length > 1 || joined[2]!.length >= 3)) code = word;
    else if (/^[a-z]{2,4}$/.test(word) && !NOT_A_CODE.has(word) && /^\d{3,5}[a-z]{0,4}$/.test(next)) {
      code = word + next;
      after = at + 2;
    }
    if (!code) continue;
    // «LR 1006 Inv G6»: the generation is another machine, with another price.
    const generation = words.slice(after, after + 3).find((other) => /^g\d{1,2}$/.test(other));
    return generation && !code.endsWith(generation) ? `${code} ${generation}` : code;
  }
  return null;
}
