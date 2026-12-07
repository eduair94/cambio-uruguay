// Lo que el texto del vendedor dice y la tarjeta no: otro precio, «para repuesto», «no prende»,
// «VENDIDO». Lo lee la vista rápida de los avisos de Facebook (docs/app/FB_FOTOS.md, «Lo que dice el
// vendedor») sobre la descripción que copió `currency-fb-photos`.
//
// Precisión sobre recall, como el riesgo declarado de autos: la vista rápida CITA al vendedor, nunca
// concluye por él, y lo negado no cuenta («no le falla nada», «no vendo partes», «si no funciona te
// devuelvo»). Medido el 7/12/2026 sobre las primeras 67 fichas leídas: «990USD» y «850 dólares» en
// monopatines que la tarjeta daba a $ 25.000 y $ 24.000, y «PARA REPUESTO» en uno de $ 4.000.

export type CardCurrency = 'UYU' | 'USD'

/** El precio de la tarjeta, en número: contra él se compara lo que escribe el vendedor. */
export interface CardPrice {
  amount: number
  currency: CardCurrency
}

export type SellerTextKind = 'otherPrice' | 'forParts' | 'notWorking' | 'soldInText'

export interface SellerTextFinding {
  kind: SellerTextKind
  /** Las palabras del vendedor, tal como las escribió. */
  quote: string
}

interface WrittenAmount {
  value: number
  /** Null cuando el vendedor no escribió moneda («Pido 25 mil»). */
  currency: CardCurrency | null
  /** «me valió», «vale», «nuevo sale»: el precio de otra cosa (de lista, de compra), no el pedido. */
  reference: boolean
  raw: string
}

/**
 * Un dólar uruguayo nunca cuesta menos de 30 ni más de 50 pesos en el horizonte de un aviso: dentro
 * de ese rango, «US$ 600» y una tarjeta de $ 24.000 dicen lo mismo en dos monedas.
 */
const USD_UYU = { min: 30, max: 50 } as const
/** Dos montos de la misma moneda a menos de esto son el mismo precio (un redondeo, no otro). */
const SAME_PRICE = 0.03
/** Con más montos que esto el texto es una lista de precios, no el precio del aviso. */
const MAX_AMOUNTS = 3

// «U$U» son dólares y va primero: sin eso el «$u» de pesos engancha en el medio (la trampa de autos,
// AGENTS.md). Y el «$u» de pesos exige que no venga una letra pegada adelante.
const USD_MARK = String.raw`u\$u|u\$s|us\$|u\$d|usd|u\$|d[oó]lares?|dls`
const UYU_MARK = String.raw`(?<![a-z])\$u|\$\s?uy|pesos|\$`
const AMOUNT = new RegExp(
  String.raw`(?<pre>${USD_MARK}|${UYU_MARK})?\s?(?<num>\d{1,3}(?:\.\d{3})+|\d+(?:,\d+)?)\s?(?<mil>mil\b|k\b)?\s?(?<post>${USD_MARK}|pesos)?`,
  'gi'
)
const IS_USD = new RegExp(`^(?:${USD_MARK})$`, 'i')
// Medido el 7/12/2026: tres de cuatro «otro precio» eran el precio de otra cosa —«$37.000 me valió»,
// «vale 850 dólares», «su valor en el mercado es de 990USD. Pido 25 mil»—, dentro de la misma frase.
// `\b` no sirve después de una vocal con tilde (en JS no es letra): el final de palabra se escribe a mano.
const REFERENCE_BEFORE =
  /\b(?:val[eí]a?|valor|vali[oó]|cost[oó]|cuesta|sale|sal[ií]a|pagu[eé]|nuev[oa]s?|mercado|lista|compr[eé])(?![\wáéíóúñ])[^.!?\n]{0,25}$/i
const REFERENCE_AFTER =
  /^[^.!?\n\d]{0,12}\b(?:vali[oó]|cost[oó]|pagu[eé]|sal[ií]a|nuev[oa]s?)(?![\wáéíóúñ])/i

function writtenAmounts(text: string): WrittenAmount[] {
  const out: WrittenAmount[] = []
  for (const match of text.matchAll(AMOUNT)) {
    const groups = match.groups ?? {}
    const mark = (groups.pre || groups.post || '').toLowerCase()
    let value = Number(groups.num!.replace(/\./g, '').replace(',', '.'))
    if (groups.mil) value *= 1000
    const currency: CardCurrency | null = !mark ? null : IS_USD.test(mark) ? 'USD' : 'UYU'
    // Debajo de esto es una cuota, un descuento o un costo de envío, no el precio de lo que se vende.
    if (!Number.isFinite(value) || value < (currency === 'USD' ? 10 : 100)) continue
    const at = match.index ?? 0
    const reference =
      REFERENCE_BEFORE.test(text.slice(Math.max(0, at - 40), at)) ||
      REFERENCE_AFTER.test(text.slice(at + match[0].length, at + match[0].length + 30))
    out.push({ value, currency, reference, raw: match[0].trim() })
  }
  return out
}

/** Un monto sin moneda escrita se lee en la de la tarjeta: «Pido 25 mil» contra $ 25.000 coincide. */
function samePrice(written: WrittenAmount, card: CardPrice): boolean {
  const currency = written.currency ?? card.currency
  if (currency === card.currency)
    return Math.abs(written.value - card.amount) <= card.amount * SAME_PRICE
  const [usd, uyu] =
    currency === 'USD' ? [written.value, card.amount] : [card.amount, written.value]
  return uyu / usd >= USD_UYU.min && uyu / usd <= USD_UYU.max
}

/** Una frase con su guarda: lo que la precede y la vuelve negación o condición no cuenta. */
const PHRASES: ReadonlyArray<{
  kind: Exclude<SellerTextKind, 'otherPrice'>
  find: RegExp
  unless?: RegExp
}> = [
  { kind: 'forParts', find: /\bpara repuestos?\b/i },
  {
    kind: 'forParts',
    find: /\b(?:se vende|vendo|venta) (?:en|por) partes\b/i,
    unless: /\bno\s+$/i,
  },
  {
    kind: 'notWorking',
    find: /\bno (?:funciona|anda|prende|enciende|arranca|carga)\b(?!\s+(?:mal|nada mal))/i,
    // «si no funciona te devuelvo», «que no anda nunca más lento»: condición o comparación.
    unless: /\b(?:si|que|cuando|nunca)\s+$/i,
  },
  { kind: 'notWorking', find: /\b(?:a|para) (?:reparar|arreglar)\b/i },
  { kind: 'notWorking', find: /\bnecesita (?:reparaci[oó]n|arreglo)\b/i },
  // En mayúsculas o «ya está vendido»: «el más vendido» describe el modelo, no el aviso.
  { kind: 'soldInText', find: /\b(?:VENDID[OA]S?|RESERVAD[OA]S?)\b/, unless: /\bm[aá]s\s+$/i },
  { kind: 'soldInText', find: /\bya (?:est[aá] |fue )?(?:vendid[oa]|reservad[oa])\b/i },
]

/** Lo que el texto del vendedor dice y la tarjeta no; vacío si no dice nada de eso. */
export function sellerTextFindings(
  description: string | null | undefined,
  card: CardPrice | null | undefined
): SellerTextFinding[] {
  const text = description?.trim()
  if (!text) return []
  const out: SellerTextFinding[] = []
  const seen = new Set<SellerTextKind>()
  for (const phrase of PHRASES) {
    if (seen.has(phrase.kind)) continue
    for (const match of text.matchAll(new RegExp(phrase.find.source, `${phrase.find.flags}g`))) {
      const before = text.slice(Math.max(0, match.index! - 20), match.index)
      if (phrase.unless?.test(before)) continue
      out.push({ kind: phrase.kind, quote: match[0] })
      seen.add(phrase.kind)
      break
    }
  }
  if (card && Number.isFinite(card.amount) && card.amount > 0) {
    const amounts = writtenAmounts(text)
    // Lo que se cita es un monto CON moneda que no es el precio de otra cosa; cualquier monto que
    // coincide con la tarjeta, con moneda o sin ella, dice que el texto y la tarjeta concuerdan.
    const asked = amounts.filter(a => a.currency && !a.reference)
    if (asked.length && asked.length <= MAX_AMOUNTS && !amounts.some(a => samePrice(a, card)))
      out.unshift({ kind: 'otherPrice', quote: asked[0]!.raw })
  }
  return out
}
