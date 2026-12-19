// «¿Cuánto me toca con MI tarjeta?» — lee el texto del beneficio y lo resuelve para un producto.
//
// POR QUÉ EXISTE: el catálogo trae el beneficio como una frase («15% con tarjetas de crédito Itaú,
// 20% con Itaú Platinum y 25% con Itaú Infinite y Black») y la página la mostraba entera. Quien
// tiene una Platinum tenía que leer la frase en cada comercio para saber que su número es 20. Medido
// sobre los 277 textos distintos del catálogo (18/12/2026): 260 traen un porcentaje y 69 nombran el
// producto. Ninguno trae tope ni fecha de fin: eso no sale de acá.
//
// REGLA: precisión sobre recall. Un número se afirma como exacto sólo cuando la frase lo sostiene;
// si hay dos lecturas posibles (porcentajes que cambian por día, por rubro del producto, por un
// programa de terceros) la respuesta es «hasta N%» y la frase completa sigue al lado. Y nunca se
// inventa una cifra: todo número que sale de acá está escrito en el texto (hay test).

export type BenefitKind = 'credit' | 'debit'
export type CardNetwork = 'visa' | 'mastercard' | 'amex'

/** Un producto concreto de una tarjeta del catálogo («Platinum» de «Scotiabank Crédito»). */
export interface CardProduct {
  id: string
  label: string
  /** Niveles con los que un texto puede nombrarlo. Vacío = la tarjeta clásica, sin nivel. */
  tiers: string[]
  network?: CardNetwork
}

const p = (id: string, label: string, tiers: string[], network?: CardNetwork): CardProduct => ({
  id,
  label,
  tiers,
  network,
})

/**
 * Los productos que se pueden elegir por tarjeta. Sólo figuran los emisores cuyos beneficios
 * distinguen productos; en los demás (OCA, BBVA débito, los de una sola tarjeta) el beneficio es
 * el mismo para todos y preguntar sería ruido.
 *
 * Los niveles salen de los textos del catálogo, no de los tarifarios: un producto que ningún texto
 * nombra no cambia ninguna respuesta. En Itaú débito los textos sólo nombran «Volar»; «Personal
 * Bank» figura porque la segunda fuente publica ofertas sólo para ese producto
 * (`SOURCE_PRODUCT_IDS` en utils/discountOffers.ts), así que sin elegir no hay número exacto.
 */
export const BANKOS_CARD_PRODUCTS: Readonly<Record<string, CardProduct[]>> = {
  itau_credit: [
    p('clasica', 'Internacional u Oro', []),
    p('platinum', 'Platinum', ['platinum']),
    p('infinite', 'Infinite', ['infinite']),
    p('black', 'Black', ['black']),
  ],
  itau_debit: [
    p('comun', 'Común', []),
    p('volar', 'Volar', ['volar']),
    p('personal-bank', 'Personal Bank', []),
  ],
  bbva_credit: [
    p('internacional', 'Internacional', ['internacional']),
    p('oro', 'Oro', ['oro']),
    p('platinum', 'Platinum', ['platinum']),
    p('black', 'Black', ['black']),
    p('infinite', 'Infinite', ['infinite']),
  ],
  santander_credit: [
    p('clasica', 'Clásica', []),
    p('select', 'Select', ['select']),
    p('platinum', 'Platinum', ['platinum']),
    p('infinite', 'Infinite', ['infinite']),
    p('black', 'Black', ['black']),
    p('private', 'Private Banking', ['private']),
    p('hipermas', 'Hipermás', ['hipermas']),
  ],
  santander_debit: [
    p('clasica', 'Clásica', []),
    p('select', 'Select', ['select']),
    p('private', 'Private Banking', ['private']),
  ],
  scotiabank_credit: [
    p('clasica', 'Clásica', []),
    p('gold', 'Gold', ['oro']),
    p('platinum', 'Platinum', ['platinum']),
    p('infinite', 'Infinite', ['infinite']),
    p('amex-platinum', 'Platinum American Express', ['platinum'], 'amex'),
  ],
  scotiabank_debit: [
    p('clasica', 'Clásica', []),
    p('premium', 'Premium', ['premium']),
    p('infinite', 'Infinite', ['infinite']),
  ],
  brou_credit: [
    p('visa', 'Visa Internacional u Oro', ['internacional', 'oro'], 'visa'),
    p('visa-platinum', 'Visa Platinum', ['platinum'], 'visa'),
    p('visa-infinite', 'Visa Infinite', ['infinite'], 'visa'),
    p('mc', 'Recompensa Mastercard', ['internacional', 'oro'], 'mastercard'),
    p('mc-platinum', 'Recompensa Mastercard Platinum', ['platinum'], 'mastercard'),
    p('mc-black', 'Recompensa Mastercard Black', ['black'], 'mastercard'),
  ],
  brou_debit: [p('visa', 'Visa', [], 'visa'), p('mc', 'Recompensa Mastercard', [], 'mastercard')],
}

/** localStorage del producto elegido por tarjeta: `{ scotiabank_credit: 'platinum' }`. */
export const BANKOS_PRODUCTS_STORAGE = 'bankos_card_products_v1'

/** Deja sólo pares tarjeta → producto que existen en el catálogo. */
export function sanitizeCardProducts(input: unknown): Record<string, string> {
  const out: Record<string, string> = {}
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out
  for (const [cardId, productId] of Object.entries(input as Record<string, unknown>)) {
    if (typeof productId !== 'string') continue
    if (BANKOS_CARD_PRODUCTS[cardId]?.some(prod => prod.id === productId)) out[cardId] = productId
  }
  return out
}

/** El producto elegido para una tarjeta, o `null` si no eligió (o la tarjeta no tiene productos). */
export function productFor(
  cardId: string,
  chosen: Readonly<Record<string, string>>
): CardProduct | null {
  const id = chosen[cardId]
  return (id && BANKOS_CARD_PRODUCTS[cardId]?.find(prod => prod.id === id)) || null
}

// ────────────────────────────────────────────────────────────────────────────
// Lectura del texto
// ────────────────────────────────────────────────────────────────────────────

/** Sin tildes y en minúscula: «Débito», «débito» y «DEBITO» son la misma palabra. */
function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

/** Palabra del texto → nivel. «Gold» y «Oro» son el mismo nivel en dos idiomas. */
const TIER_WORDS: ReadonlyArray<[RegExp, string]> = [
  [/\binternacional(es)?\b/g, 'internacional'],
  [/\b(oro|gold)\b/g, 'oro'],
  [/\bplatinum\b/g, 'platinum'],
  [/\bblack\b/g, 'black'],
  [/\binfinite\b/g, 'infinite'],
  [/\bselect\b/g, 'select'],
  [/\bprivate\b/g, 'private'],
  [/\bpremium\b/g, 'premium'],
  [/\bpymes?\b/g, 'pyme'],
  [/\bcorporativas?\b/g, 'corporativa'],
  [/\bhipermas\b/g, 'hipermas'],
  // «15% con débito Itaú Volar»: es un producto de débito, no una palabra de la promoción.
  [/\bvolar\b/g, 'volar'],
]

const NETWORK_WORDS: ReadonlyArray<[RegExp, CardNetwork]> = [
  [/\bvisa\b/, 'visa'],
  [/\b(mastercard|recompensa)\b/, 'mastercard'],
  [/\b(american express|amex)\b/, 'amex'],
]

/** Un tramo del texto: un porcentaje y a qué tarjetas dice aplicar. */
export interface BenefitClause {
  pct: number
  /** Niveles nombrados sin decir si es crédito o débito. */
  tiers: string[]
  /** Niveles nombrados después de «crédito» / de «débito» dentro del mismo tramo. */
  creditTiers: string[]
  debitTiers: string[]
  networks: CardNetwork[]
  /** «con el resto de las tarjetas»: vale para la que no nombró ningún otro tramo. */
  rest: boolean
  /** «Hasta 30%»: el propio texto dice que ese número es un techo. */
  upTo: boolean
}

export interface ParsedBenefit {
  clauses: BenefitClause[]
  /** «+ 5% extra con la app»: se suma al tramo, no es un tramo. */
  bonusPct: number | null
  twoForOne: boolean
  /** El porcentaje es de una parte de la compra (matrícula, cuota, productos seleccionados). */
  partial: boolean
  /** Varios tramos y además días: no se sabe qué día va con qué tramo, el número es un techo. */
  dayVaries: boolean
  /**
   * El texto no se deja repartir por tarjeta: el producto viene antes del número («Con Platinum:
   * 30%») o mezcla una línea de producto con una red («PYME Mastercard»). Se informa el techo.
   */
  opaque: boolean
  /**
   * El número no es de la tarjeta bancaria sola: depende de un programa de terceros (Farmacard,
   * Farmadescuento) o de una tarjeta de club (Peñarol, Nacional, Sodimac, Comunidad Plus). No se
   * afirma ningún porcentaje; queda la frase.
   */
  noNumber: boolean
}

const DAY_WORDS =
  /\b(?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?|todos los dias|fin(?:es)? de semana)\b/

const PARTIAL_WORDS =
  /\b(?:matricula|cuota|mensualidad|plan|tarifa|seleccionad[oa]s?|temporada|recargas?|entradas?|pase libre|cursos?|actividades)\b/

const NO_NUMBER_WORDS =
  /\b(?:farmacard|farmadescuento|penarol|nacional de football|sodimac|comunidad plus)\b/

/** Niveles de un trozo de texto, repartidos según venga antes «crédito» o «débito». */
function scanTiers(segment: string): Pick<BenefitClause, 'tiers' | 'creditTiers' | 'debitTiers'> {
  const hits: Array<{ at: number; tier?: string; kind?: BenefitKind }> = []
  for (const [re, tier] of TIER_WORDS) {
    for (const m of segment.matchAll(re)) hits.push({ at: m.index ?? 0, tier })
  }
  for (const m of segment.matchAll(/\b(credito|debito)\b/g)) {
    hits.push({ at: m.index ?? 0, kind: m[1] === 'credito' ? 'credit' : 'debit' })
  }
  hits.sort((a, b) => a.at - b.at)
  const out = { tiers: [] as string[], creditTiers: [] as string[], debitTiers: [] as string[] }
  let scope: BenefitKind | null = null
  for (const hit of hits) {
    if (hit.kind) {
      scope = hit.kind
      continue
    }
    const tier = hit.tier as string
    const bucket =
      scope === 'credit' ? out.creditTiers : scope === 'debit' ? out.debitTiers : out.tiers
    if (!bucket.includes(tier)) bucket.push(tier)
  }
  return out
}

/** Lee el texto de un beneficio. Puro y total: cualquier texto devuelve algo, nunca tira. */
export function parseBenefit(text: string | null | undefined): ParsedBenefit {
  const raw = fold(String(text ?? ''))
  const twoForOne = /\b2\s*x\s*1\b/.test(raw)

  // El extra de la app se saca antes de cortar tramos: «10% … + 5% extra» es un tramo de 10.
  let bonusPct: number | null = null
  const body = raw.replace(/\+\s*(\d{1,3})\s*%/g, (_m, n: string) => {
    bonusPct = Math.max(bonusPct ?? 0, Number(n))
    return ' '
  })

  const marks = [...body.matchAll(/(\d{1,3})\s*%/g)]
    .map(m => ({ at: m.index ?? 0, pct: Number(m[1]) }))
    .filter(m => m.pct > 0 && m.pct <= 100)

  const clauses: BenefitClause[] = marks.map((mark, i) => {
    const segment = body.slice(mark.at, marks[i + 1]?.at ?? body.length)
    return {
      pct: mark.pct,
      ...scanTiers(segment),
      networks: NETWORK_WORDS.filter(([re]) => re.test(segment)).map(([, net]) => net),
      rest: /\bresto\b/.test(segment),
      upTo: /\bhasta\s+(?:un\s+)?$/.test(body.slice(0, mark.at)),
    }
  })

  const namesProducts = clauses.some(
    c => c.tiers.length || c.creditTiers.length || c.debitTiers.length || c.networks.length
  )
  const opaque =
    // «Con Platinum, Black e Infinite: pack gratis»: el producto va ANTES del número.
    /(?:^|[.;/]\s*)con [^%]*?:/.test(raw) ||
    raw.trim().startsWith('con ') ||
    // «BROU Recompensa Mastercard, BROU PYME Mastercard y BROU PYME Mastercard Platinum»: los
    // niveles son de la línea PYME y la Recompensa va nombrada sin nivel.
    clauses.some(c => c.networks.length > 0 && [...c.tiers, ...c.creditTiers].includes('pyme'))

  return {
    clauses,
    bonusPct,
    twoForOne,
    partial: PARTIAL_WORDS.test(raw),
    // «15% todos los días… los lunes 20% con Platinum».
    dayVaries: clauses.length > 1 && namesProducts && DAY_WORDS.test(raw),
    opaque,
    noNumber: NO_NUMBER_WORDS.test(raw),
  }
}

// ────────────────────────────────────────────────────────────────────────────
// Resolución para una tarjeta
// ────────────────────────────────────────────────────────────────────────────

export interface ResolvedBenefit {
  /** El beneficio no alcanza a este producto: el texto nombra otros y ninguno general. */
  applies: boolean
  /** El número (el mayor que le toca), o `null` si el texto no trae porcentaje. */
  pct: number | null
  /** `true`: ese es SU número. `false`: es un techo («hasta»). */
  exact: boolean
  bonusPct: number | null
  twoForOne: boolean
  /** El número cambia según el producto y todavía no eligió cuál tiene. */
  dependsOnProduct: boolean
  /** «25%», «hasta 25%», «2x1» o '' cuando no hay nada que resumir. */
  label: string
}

function tiersFor(clause: BenefitClause, kind: BenefitKind): string[] {
  const scoped = kind === 'credit' ? clause.creditTiers : clause.debitTiers
  // «Platinum, Infinite, Gold y Débito Premium»: para débito mandan los de débito.
  return scoped.length ? scoped : clause.tiers
}

/** ¿Este tramo distingue productos para este medio de pago? */
function isSpecific(clause: BenefitClause, kind: BenefitKind): boolean {
  if (clause.rest) return false
  return tiersFor(clause, kind).length > 0 || clause.networks.includes('amex')
}

type Fit = 'specific' | 'general' | 'no'

function fit(clause: BenefitClause, kind: BenefitKind, product: CardProduct): Fit {
  if (clause.rest) return 'general'
  // «Platinum Card American Express»: sólo esa, aunque diga «Platinum».
  if (clause.networks.includes('amex') && clause.networks.length === 1) {
    return product.network === 'amex' ? 'specific' : 'no'
  }
  const tiers = tiersFor(clause, kind)
  if (tiers.length) return product.tiers.some(t => tiers.includes(t)) ? 'specific' : 'no'
  // Sin nivel y con UNA sola red («con BROU Visa»): es de esa red.
  if (clause.networks.length === 1 && product.network && product.network !== 'amex') {
    return clause.networks[0] === product.network ? 'general' : 'no'
  }
  return 'general'
}

/**
 * Escalón de cada nivel. Sólo se usa para NO esconder: si un texto nombra niveles iguales o más
 * bajos que el del visitante y ninguno general («20% con Internacional y Oro», y tiene Platinum),
 * lo más probable es que la frase esté incompleta, no que la tarjeta más cara quede afuera. Se
 * muestra como techo. Al revés (nombra sólo niveles más altos) sí es un «no aplica».
 */
const TIER_RANK: Readonly<Record<string, number>> = {
  internacional: 1,
  oro: 1,
  pyme: 1,
  corporativa: 1,
  hipermas: 1,
  platinum: 2,
  select: 2,
  premium: 2,
  black: 3,
  infinite: 3,
  private: 3,
  // No es un escalón sobre el débito común: va en 2 para que un texto que sólo nombra Volar sea
  // «no aplica» para las demás tarjetas de débito, y no un techo.
  volar: 2,
}
const rankOf = (tiers: string[]): number => Math.max(1, ...tiers.map(t => TIER_RANK[t] ?? 1))

/** Tramos que nombran sólo niveles hasta el del producto, de una red que no lo excluye. */
function lowerTierClauses(
  clauses: BenefitClause[],
  kind: BenefitKind,
  product: CardProduct
): BenefitClause[] {
  const rank = rankOf(product.tiers)
  return clauses.filter(c => {
    if (c.networks.includes('amex') && c.networks.length === 1) return false
    const tiers = tiersFor(c, kind)
    return tiers.length > 0 && rankOf(tiers) <= rank
  })
}

function labelOf(pct: number | null, exact: boolean, twoForOne: boolean): string {
  if (pct == null) return twoForOne ? '2x1' : ''
  return exact ? `${pct}%` : `hasta ${pct}%`
}

/**
 * Qué le toca a `product` con este texto. `product` en `null` = no eligió producto (o la tarjeta
 * no tiene): se informa el techo del texto y si elegir cambiaría la respuesta.
 */
export function resolveBenefit(
  text: string | null | undefined,
  kind: BenefitKind,
  product: CardProduct | null = null
): ResolvedBenefit {
  const parsed = parseBenefit(text)
  const { clauses, bonusPct, twoForOne } = parsed
  const base = { bonusPct, twoForOne }
  const hedged = parsed.partial || parsed.dayVaries

  const summary = (pool: BenefitClause[], exactIfSingle: boolean, dependsOnProduct: boolean) => {
    const pcts = [...new Set(pool.map(c => c.pct))]
    const pct = pcts.length ? Math.max(...pcts) : null
    const exact =
      pct != null && pcts.length === 1 && exactIfSingle && !hedged && !pool.some(c => c.upTo)
    return {
      ...base,
      applies: true,
      pct,
      exact,
      dependsOnProduct,
      label: labelOf(pct, exact, twoForOne),
    }
  }

  if (!clauses.length || parsed.noNumber) return summary([], false, false)

  // Sin producto elegido, o con un texto que no se deja repartir: el techo, sin más.
  if (!product || parsed.opaque) {
    const distinguishes = clauses.some(c => isSpecific(c, kind) || c.networks.length === 1)
    return summary(clauses, true, !product && distinguishes && !parsed.opaque)
  }

  const fits = clauses.map(c => fit(c, kind, product))
  const specific = clauses.filter((_c, i) => fits[i] === 'specific')
  const general = clauses.filter((_c, i) => fits[i] === 'general')
  if (!specific.length && !general.length) {
    const lower = lowerTierClauses(clauses, kind, product)
    if (lower.length) return summary(lower, false, false)
    return { ...base, applies: false, pct: null, exact: false, dependsOnProduct: false, label: '' }
  }
  // El tramo que nombra su producto le gana al general: «15% con crédito, 25% con Platinum».
  return summary(specific.length ? specific : general, true, false)
}

/** Lo mejor entre varias tarjetas del visitante en un mismo comercio. */
export interface BestBenefit extends ResolvedBenefit {
  bankId: string
  kind: BenefitKind
}

/** Para ordenar: el porcentaje; un 2x1 sin número vale como la mitad de precio. */
export function benefitRank(b: Pick<ResolvedBenefit, 'pct' | 'twoForOne' | 'exact'>): number {
  const value = b.pct ?? (b.twoForOne ? 50 : 0)
  // A igual número, el exacto antes que el «hasta».
  return value + (b.exact ? 0.5 : 0)
}

export function pickBest(candidates: BestBenefit[]): BestBenefit | null {
  let best: BestBenefit | null = null
  for (const c of candidates) {
    if (!c.applies) continue
    if (!best || benefitRank(c) > benefitRank(best)) best = c
  }
  return best
}
