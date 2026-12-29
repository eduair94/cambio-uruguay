// Which guarantee each advert NAMES, provider by provider. `guarantees.ts` answers which KIND it takes
// (all the insurers are one kind there); this is the count behind the tier list of guarantees
// (app/utils/rentGuarantees.ts), which needs to know that Porto is asked for by name and SBI is not.

import { plainText } from "./guarantees";

export interface GuaranteeAd {
  offers?: ReadonlyArray<{
    identity?: { guaranteeText?: string; description?: string };
    details?: { guaranteeText?: string; description?: string };
  }>;
}

const INSURERS: Readonly<Record<string, RegExp>> = {
  porto: /\bporto\b(?!\s+(?:alegre|bel))/i,
  sura: /\bsura\b/i,
  mapfre: /map[fh]re/i,
  sancor: /sancor/i,
  bse: /\bb\.?s\.?e\.?\b|banco de seguros/i,
  sbi: /\bsbi\b/i,
  surco: /\bsurco\b/i,
  zurich: /zurich/i,
  "san-cristobal": /san crist[oó]bal seg/i,
};
const OTHERS: Readonly<Record<string, RegExp>> = {
  fideciu: /fide[cs]iu?/i,
  anda: /\banda\b/i,
  cgn: /contadur[ií]a|\bc\.?g\.?n\.?\b/i,
  fga: /\bfga\b|\bmvotm?a?\b|fondo de garant/i,
  bhu: /\bbhu\b/i,
};
const ANY_INSURER = /aseguradoras?|compa[ñn][ií]as? de seguro|seguros? de (?:alquiler|garant)/i;

/** The agency selling itself as a broker says nothing about what the owner takes (guarantees.ts). */
const BROKER_AD =
  /(somos|soy)\s+corredor|corredores?\s+de\s+(seguros?|porto)|gestionamos\s+(tu|su)\s+garant|tramit[aá]\s+con\s+nosotros/i;

/** What the advert says around the word «garantía»: the window measured in guarantees.ts. */
function aroundGuarantee(advert: string): string {
  const text = plainText(advert)
    .split(/(?<=[.;!?])\s+/)
    .filter(sentence => !BROKER_AD.test(sentence))
    .join(" ");
  return [...text.matchAll(/garant[ií]as?\b/gi)]
    .map(match => text.slice(Math.max(0, match.index - 90), match.index + match[0].length + 160))
    .join(" ");
}

const percent = (part: number, total: number) => (total ? Math.round((1000 * part) / total) / 10 : 0);

export function countGuaranteeAds(adverts: Iterable<string>) {
  const named = new Map<string, number>();
  let total = 0;
  let anyInsurer = 0;
  for (const advert of adverts) {
    const text = aroundGuarantee(advert);
    const insurers = Object.keys(INSURERS).filter(id => INSURERS[id]!.test(text));
    const others = Object.keys(OTHERS).filter(id => OTHERS[id]!.test(text));
    const generic = ANY_INSURER.test(text);
    if (!insurers.length && !others.length && !generic) continue;
    total++;
    // «Aseguradoras» and no name: any of them is worth proposing.
    if (generic && !insurers.length) anyInsurer++;
    for (const id of [...insurers, ...others]) named.set(id, (named.get(id) ?? 0) + 1);
  }
  const shares = Object.fromEntries(
    [...Object.keys(INSURERS), ...Object.keys(OTHERS)]
      .map(id => [id, percent(named.get(id) ?? 0, total)] as const)
      .sort((a, b) => b[1] - a[1]),
  );
  return { total, anyInsurerPct: percent(anyInsurer, total), shares };
}
