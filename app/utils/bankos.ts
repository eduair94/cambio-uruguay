// Static Bankos catalogs (banks + cards) and shared types, extracted from the Bankos app
// (com.anonymous.bankos v1.1.8). Pure data, no secrets — safe to import on the client for the
// card selector. The live/fallback data plumbing lives in server/utils/bankos.ts.

export interface BankosBank {
  id: string
  name: string
  color: string
  unique?: string
}

export interface BankosCard {
  id: string
  name: string
  bankId: string
  type: 'credit' | 'debit'
}

/** The 10 issuers Bankos supports (id, display name, brand colour). */
export const BANKOS_BANKS: BankosBank[] = [
  { id: 'itau', name: 'Itaú', color: '#EC7000' },
  { id: 'bbva', name: 'BBVA', color: '#1973B8' },
  { id: 'santander', name: 'Santander', color: '#EC0000' },
  { id: 'scotiabank', name: 'Scotiabank', color: '#EC111A' },
  { id: 'brou', name: 'BROU', color: '#005ca7' },
  { id: 'oca', name: 'OCA', color: '#006ed2' },
  { id: 'clubelpais', name: 'Club El País', color: '#a0d9f7', unique: 'Tarjeta' },
  { id: 'mercadopago', name: 'Mercado Pago', color: '#00aff0', unique: 'QR' },
  { id: 'prex', name: 'Prex', color: '#5c19ae', unique: 'Tarjeta' },
  { id: 'anda', name: 'ANDA', color: '#4464dd', unique: 'Crédito' },
]

/**
 * Los emisores que son bancos. OCA, Club El País, Mercado Pago, Prex y ANDA emiten tarjeta pero no
 * son bancos: un título que dice «4 bancos» contándolos promete algo que la página no tiene.
 */
export const BANKOS_ACTUAL_BANK_IDS: ReadonlySet<string> = new Set([
  'itau',
  'bbva',
  'santander',
  'scotiabank',
  'brou',
])

/** The 16 selectable cards (bank × credit/debit), as the app lists them. */
export const BANKOS_CARDS: BankosCard[] = [
  { id: 'itau_debit', name: 'Itaú Débito', bankId: 'itau', type: 'debit' },
  { id: 'itau_credit', name: 'Itaú Crédito', bankId: 'itau', type: 'credit' },
  { id: 'bbva_debit', name: 'BBVA Débito', bankId: 'bbva', type: 'debit' },
  { id: 'bbva_credit', name: 'BBVA Crédito', bankId: 'bbva', type: 'credit' },
  { id: 'santander_debit', name: 'Santander Débito', bankId: 'santander', type: 'debit' },
  { id: 'santander_credit', name: 'Santander Crédito', bankId: 'santander', type: 'credit' },
  { id: 'scotiabank_debit', name: 'Scotiabank Débito', bankId: 'scotiabank', type: 'debit' },
  { id: 'scotiabank_credit', name: 'Scotiabank Crédito', bankId: 'scotiabank', type: 'credit' },
  { id: 'brou_debit', name: 'BROU Débito', bankId: 'brou', type: 'debit' },
  { id: 'brou_credit', name: 'BROU Crédito', bankId: 'brou', type: 'credit' },
  { id: 'oca_debit', name: 'OCA Débito', bankId: 'oca', type: 'debit' },
  { id: 'oca_credit', name: 'OCA Crédito', bankId: 'oca', type: 'credit' },
  { id: 'clubelpais_debit', name: 'Tarjeta Club El País', bankId: 'clubelpais', type: 'debit' },
  { id: 'mercadopago_debit', name: 'Mercado Pago', bankId: 'mercadopago', type: 'debit' },
  { id: 'prex_debit', name: 'Tarjeta Prex', bankId: 'prex', type: 'debit' },
  { id: 'anda_credit', name: 'ANDA Crédito', bankId: 'anda', type: 'credit' },
]

export const BANKOS_BANK_BY_ID: Record<string, BankosBank> = Object.fromEntries(
  BANKOS_BANKS.map(b => [b.id, b])
)
export const BANKOS_CARD_BY_ID: Record<string, BankosCard> = Object.fromEntries(
  BANKOS_CARDS.map(c => [c.id, c])
)

/** One store on the map: a brand location, plus which of the chosen banks discount it. */
export interface BankosDiscountBank {
  bankId: string
  bankName: string
  color: string
  creditDescription: string | null
  debitDescription: string | null
  hasCredit: boolean
  hasDebit: boolean
  /**
   * Weekdays the benefit applies on, ISO-8601: 1 = lunes … 7 = domingo. `null` = every day.
   *
   * The numbering is not documented anywhere — it was verified against the discount text of every
   * row that names its days: 190/190 agreed ("los miércoles, sábados y domingos" → [3,6,7],
   * "de lunes a jueves" → [1,2,3,4]), 0 mismatches. See tests/unit/bankosDays.test.ts.
   */
  availableDays: number[] | null
  /**
   * Con cuál de los medios de pago que el visitante EFECTIVAMENTE tiene aplica el beneficio.
   *
   * Lo llena `flattenForCards`. Sin esto la ficha le mostraba el texto de crédito a alguien que
   * sólo eligió la tarjeta de débito — y el mapa le mostraba 1.031 comercios donde su tarjeta no
   * sirve (medido: BROU devuelve 1.224 locales y sólo 193 dan beneficio con débito).
   */
  matchedKinds?: Array<'credit' | 'debit'>
  /** De dónde sale el beneficio. Ausente = Bankos (la forma de siempre). */
  source?: 'kingui' | 'both'
  /** Con qué tipos de tarjeta hay ofertas por producto de la segunda fuente en este par. */
  offerKinds?: Array<'credit' | 'debit'>
  /** La fuente no dice si es crédito o débito: se lista en los dos, sin confirmar. */
  kindUnconfirmed?: boolean
  /** La fuente no dice qué días rige: `availableDays` null no afirma «todos los días». */
  daysUnconfirmed?: boolean
  /** `availableDays` sale del texto del beneficio («los viernes»): la fuente no los traía. */
  daysFromText?: boolean
}
/**
 * ¿El beneficio de este emisor en este local se paga con `kind`? La frase de Bankos de ese medio de
 * pago o una oferta por producto de la segunda fuente: un par que Bankos publica sólo en crédito
 * puede tener, en Tengui, una oferta de débito. La misma regla para el mapa (`flattenForCards`) y
 * para la búsqueda («farmacia débito»), así que no pueden contradecirse.
 */
export function bankPaysWith(
  bank: Pick<
    BankosDiscountBank,
    'hasCredit' | 'hasDebit' | 'creditDescription' | 'debitDescription' | 'offerKinds'
  >,
  kind: 'credit' | 'debit'
): boolean {
  return (
    (kind === 'credit'
      ? bank.hasCredit && !!bank.creditDescription
      : bank.hasDebit && !!bank.debitDescription) || !!bank.offerKinds?.includes(kind)
  )
}

export interface BankosItem {
  locationId: string
  brandId: string
  brandName: string
  categories: string[]
  /** Extra search terms the source carries for some brands (≈375 of them). */
  keywords: string[]
  rating: number
  lat: number
  lng: number
  banks: BankosDiscountBank[]
  /**
   * Issuers that ALSO discount this brand but whose cards you did not select — i.e. the card you
   * would have wanted here. Empty when your selection already covers every issuer for the brand.
   */
  otherBanks: { bankId: string; bankName: string; color: string }[]
  /** El local lo aporta Tengui (id `kingui-…`). Ausente = local de Bankos. */
  source?: 'kingui'
  /**
   * La marca no tiene ningún local con coordenadas: es un resultado de marca (id
   * `kingui-brand-…`), sin pin. `lat`/`lng` no significan nada en estas filas.
   */
  brandOnly?: boolean
}

/** ISO weekday (1 = lunes … 7 = domingo) → label. */
export const BANKOS_DAY_LABELS: Record<number, string> = {
  1: 'lunes',
  2: 'martes',
  3: 'miércoles',
  4: 'jueves',
  5: 'viernes',
  6: 'sábados',
  7: 'domingos',
}

const ISO_WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/**
 * Today's ISO weekday (1 = lunes … 7 = domingo) in Montevideo.
 *
 * Read in Montevideo's zone, not the runtime's: `getDay()` is the server's (UTC) weekday, so from
 * 21:00 in Uruguay the server already served tomorrow's discounts as "hoy" and the browser swapped
 * them on hydration.
 */
export function isoWeekdayToday(now: Date = new Date()): number {
  const name = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Montevideo',
    weekday: 'short',
  }).format(now)
  return ISO_WEEKDAYS.indexOf(name) + 1
}

/** Does this bank's benefit apply on `day`? A null/empty `availableDays` means every day. */
export function appliesOnDay(
  bank: Pick<BankosDiscountBank, 'availableDays'>,
  day: number
): boolean {
  const days = bank.availableDays
  if (!days || !days.length) return true
  return days.includes(day)
}

const TEXT_DAY: Readonly<Record<string, number>> = {
  lunes: 1,
  martes: 2,
  miercoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
  sabados: 6,
  domingo: 7,
  domingos: 7,
}
const DAY_ALT = 'lunes|martes|miercoles|jueves|viernes|sabados?|domingos?'
const DAY_RANGE_RE = new RegExp(`\\b(${DAY_ALT})\\s+(?:a|al)\\s+(${DAY_ALT})\\b`, 'g')
const DAY_WORD_RE = new RegExp(`\\b(${DAY_ALT})\\b`, 'g')
/** Lo que vuelve ambigua la lista de días: todos los días, excepciones, una fecha. */
const DAY_ABSTAIN_RE = new RegExp(
  [
    '\\btodos los dias\\b',
    '\\bcualquier dia\\b',
    '\\b(?:resto|demas|otros) (?:de )?(?:los )?dias\\b',
    '\\b(?:excepto|salvo|menos|no valido|no aplica|no incluye)\\b',
    // «domingo 15 de marzo» es una fecha; «viernes 20%» y «lunes 2x1» no.
    `\\b(?:${DAY_ALT})\\s+\\d{1,2}(?!\\d|\\s*%|x)`,
  ].join('|')
)

/**
 * Los días que el TEXTO de un beneficio nombra como restricción, o null si no nombra ninguno o
 * si no se puede afirmar. Bankos deja `availableDays` vacío en ~600 de 8.595 filas cuyo texto
 * dice «los viernes» o «de viernes a domingo» (medido el 21/12/2026), y vacío vale «todos los
 * días»: un lunes, «Hoy» y «aplican hoy» las contaban, y «¿Tengo descuento acá?» decía «Sí».
 * Precisión sobre recall: «todos los días», una excepción o un día seguido de una fecha
 * («domingo 15») devuelven null.
 */
export function weekdaysNamedIn(text: string | null | undefined): number[] | null {
  if (!text) return null
  const folded = text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
  if (DAY_ABSTAIN_RE.test(folded)) return null
  const days = new Set<number>()
  const rest = folded.replace(DAY_RANGE_RE, (_, from: string, to: string) => {
    const a = TEXT_DAY[from]!
    const b = TEXT_DAY[to]!
    for (let d = a; ; d = (d % 7) + 1) {
      days.add(d)
      if (d === b) break
    }
    return ' '
  })
  for (const m of rest.matchAll(DAY_WORD_RE)) days.add(TEXT_DAY[m[1]!]!)
  if (/\bfin(?:es)? de semana\b/.test(rest)) {
    days.add(6)
    days.add(7)
  }
  if (!days.size || days.size === 7) return null
  return [...days].sort((a, b) => a - b)
}

/**
 * Los días de un par para las tarjetas elegidas: los de la fuente, o, si la fuente no los trae,
 * los que nombra el texto de CADA medio de pago que el visitante tiene. Si uno de esos textos no
 * nombra días (rige todos), el par rige todos: con crédito todos los días y débito sólo el
 * viernes, quien tiene las dos tiene descuento hoy.
 */
export function daysForMatchedKinds(
  bank: Pick<BankosDiscountBank, 'availableDays' | 'creditDescription' | 'debitDescription'>,
  kinds: ReadonlyArray<'credit' | 'debit'>
): number[] | null {
  if (bank.availableDays?.length) return bank.availableDays
  const union = new Set<number>()
  for (const kind of kinds) {
    const days = weekdaysNamedIn(kind === 'credit' ? bank.creditDescription : bank.debitDescription)
    if (!days) return null
    for (const d of days) union.add(d)
  }
  return union.size && union.size < 7 ? [...union].sort((a, b) => a - b) : null
}

/** "solo miércoles, sábados y domingos" — human label for a day restriction, or '' when daily. */
export function dayRestrictionLabel(days: number[] | null | undefined): string {
  if (!days || !days.length || days.length === 7) return ''
  const names = [...new Set(days)].sort((a, b) => a - b).map(d => BANKOS_DAY_LABELS[d] ?? String(d))
  if (names.length === 1) return `solo ${names[0]}`
  return `solo ${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`
}

/**
 * El estado de la segunda fuente, con su propio reloj:
 * `ok` snapshot del día · `stale` el job lleva días sin escribir (se sigue usando, y se dice) ·
 * `expired` demasiado viejo, no se usa · `missing` el job nunca escribió · `error` la base no
 * contestó y no hay lectura anterior.
 */
export type KinguiSourceState = 'ok' | 'stale' | 'expired' | 'missing' | 'error'

/** De dónde salió cada mitad del catálogo en esta respuesta. Ninguna fuente tapa a la otra. */
export interface DiscountSourcesState {
  bankos: { state: 'live' | 'snapshot' | 'down'; generatedAt: string | null }
  kingui: { state: KinguiSourceState; generatedAt: string | null }
}

export interface BankosDiscountsResponse {
  source: 'live' | 'snapshot' | 'cache'
  generatedAt: string | null
  banks: string[]
  brandsCount: number
  locationsCount: number
  items: BankosItem[]
  /** El estado de cada fuente (Bankos y Tengui), cada una con su fecha. */
  sources?: DiscountSourcesState
  /**
   * Marcas con beneficio y sin ningún local ubicable: resultados de marca, sin pin. Van aparte de
   * `items` para que nada que dibuje `items` en un mapa las vea.
   */
  brandOnly?: BankosItem[]
  /** Lo que se sabe de cada marca además de sus locales (opiniones, precio, ofertas por producto). */
  brandFacts?: Record<string, import('./discountOffers').BrandFacts>
  /** Los productos de la segunda fuente, para saber a qué tarjetas alcanza cada oferta. */
  products?: import('./discountOffers').SourceProduct[]
  /** El día de hoy en Uruguay (AAAA-MM-DD) con el que se decidió qué ofertas siguen vigentes. */
  today?: string
}

/** Distinct bankIds behind a set of selected card ids. */
export function bankIdsForCards(cardIds: string[]): string[] {
  const out = new Set<string>()
  for (const id of cardIds) {
    const card = BANKOS_CARD_BY_ID[id]
    if (card) out.add(card.bankId)
  }
  return [...out]
}

/** localStorage key for the anonymous card selection. */
export const BANKOS_CARDS_STORAGE_KEY = 'bankos_cards_v1'

/** Keep only known card ids, deduped, in catalog order — used on read from any source. */
export function sanitizeCardIds(input: unknown): string[] {
  const ids = new Set(
    (Array.isArray(input) ? input : []).filter(
      (id): id is string => typeof id === 'string' && id in BANKOS_CARD_BY_ID
    )
  )
  return BANKOS_CARDS.filter(c => ids.has(c.id)).map(c => c.id)
}

/** Union of two card-id lists (both sanitized), so login never loses a selection. */
export function mergeCardIds(a: unknown, b: unknown): string[] {
  return sanitizeCardIds([...sanitizeCardIds(a), ...sanitizeCardIds(b)])
}

/**
 * localStorage key for the anonymous favourites.
 *
 * The inline `gitleaks:allow` is a FALSE POSITIVE waiver, not a hidden credential: the secret-scan
 * gate's `generic-api-key` rule fires on any `*_KEY = '<high-entropy value>'` assignment, and this
 * is a browser storage key that ships in the client bundle by design. It is waived inline rather
 * than in `.gitleaksignore` because that file pins findings by line number, and this module changes
 * often enough that a pinned fingerprint would silently rot.
 */
export const BANKOS_FAVORITES_STORAGE_KEY = 'bankos_favorites_v1' // gitleaks:allow
/** Bound the stored list: favourites are a shortlist, not a second copy of the catalog. */
export const BANKOS_MAX_FAVORITES = 300

/**
 * Keep plausible Bankos locationIds only, deduped and capped.
 *
 * Unlike cards there is no fixed catalog to validate against (locationIds come from the live
 * feed), so this validates SHAPE: a non-empty, reasonably short string.
 */
export function sanitizeFavoriteIds(input: unknown): string[] {
  const seen = new Set<string>()
  for (const id of Array.isArray(input) ? input : []) {
    if (typeof id !== 'string') continue
    const trimmed = id.trim()
    if (!trimmed || trimmed.length > 120) continue
    seen.add(trimmed)
    if (seen.size >= BANKOS_MAX_FAVORITES) break
  }
  return [...seen]
}

/** Union of two favourite lists, so logging in never drops what you starred while logged out. */
export function mergeFavoriteIds(a: unknown, b: unknown): string[] {
  return sanitizeFavoriteIds([...sanitizeFavoriteIds(a), ...sanitizeFavoriteIds(b)])
}

/**
 * Cuántos favoritos tienen fila con las tarjetas elegidas y cuántos no. El chip decía
 * «Mis favoritos (2)» con un solo comercio a la vista y nada más (21/12/2026): el otro era de una
 * tarjeta sin marcar, o un local que el catálogo ya no trae. Desde la página no se distinguen
 * (sólo baja el catálogo de las tarjetas elegidas), así que se cuentan juntos.
 */
export function favoritesInView(
  favorites: readonly string[],
  rows: ReadonlyArray<{ locationId: string }>
): { shown: number; missing: number } {
  const wanted = new Set(favorites)
  const seen = new Set<string>()
  for (const row of rows) if (wanted.has(row.locationId)) seen.add(row.locationId)
  return { shown: seen.size, missing: wanted.size - seen.size }
}

// ────────────────────────────────────────────────────────────────────────────
// Cross-links with the card pages
//
// POR QUÉ VIVE ACÁ: /tarjetas-de-credito-uruguay y /tarjetas-de-debito-uruguay rankean el
// producto (cuánto acumulás, cuánto te cobran); el mapa contesta la otra mitad ("¿dónde tengo
// descuento con ESTA tarjeta?"). Las tres páginas tienen catálogos propios con ids propios, así
// que el puente es una tabla explícita y no un match por nombre: "Itaú Visa Débito", "Banco Itaú
// Uruguay" e `itau` no se parecen lo suficiente como para adivinar sin equivocarse.
//
// Regla: sólo se mapea lo que el emisor efectivamente tiene en Bankos. Un programa de fidelidad
// que no es una tarjeta bancaria (Puntos de Tienda Inglesa) o un emisor que Bankos no cubre
// (MiDinero, Pronto!, Creditel, Passcard, Cabal, Líder, BTG) queda fuera a propósito: es mejor no
// mostrar el link que mandar a un mapa vacío.
// ────────────────────────────────────────────────────────────────────────────

/** id de programa en `utils/cardRewards.ts` → id de banco en Bankos. */
export const BANKOS_BANK_BY_CREDIT_PROGRAM: Readonly<Record<string, string>> = {
  'brou-recompensa': 'brou',
  'scotia-puntos': 'scotiabank',
  'scotia-puntos-american-express': 'scotiabank',
  'scotia-connectmiles': 'scotiabank',
  'scotia-club-card-tienda-inglesa': 'scotiabank',
  'santander-soy-santander-puntos': 'santander',
  'bbva-puntos-bbva': 'bbva',
  'bbva-comunidad-plus': 'bbva',
  'itau-volar': 'itau',
  'itau-volar-platinum': 'itau',
  'itau-volar-black': 'itau',
  'itau-latam-pass-platinum': 'itau',
  'itau-latam-pass-internacional': 'itau',
  'oca-oca-blue': 'oca',
  'tarjeta-anda': 'anda',
}

/** id de tarjeta en `utils/debitCards.ts` → id de banco en Bankos. */
export const BANKOS_BANK_BY_DEBIT_CARD: Readonly<Record<string, string>> = {
  'itau-debito': 'itau',
  'bbva-debito': 'bbva',
  'santander-debito': 'santander',
  'scotiabank-debito': 'scotiabank',
  'brou-debito': 'brou',
  'oca-blue': 'oca',
  prex: 'prex',
  'mercado-pago': 'mercadopago',
}

/**
 * Vuelta: banco de Bankos → la ficha que lo describe en cada página de tarjetas.
 *
 * Los valores son los ids que arman el ancla (`#programa-<id>` en crédito, `#tarjeta-<id>` en
 * débito). Se guardan como strings sueltos, no importando los catálogos, para no arrastrar dos
 * archivos de datos pesados al bundle del mapa.
 */
export const BANKOS_CARD_PAGE_ANCHORS: Readonly<
  Record<string, { credit?: string; debit?: string }>
> = {
  itau: { credit: 'itau-volar', debit: 'itau-debito' },
  bbva: { credit: 'bbva-puntos-bbva', debit: 'bbva-debito' },
  santander: { credit: 'santander-soy-santander-puntos', debit: 'santander-debito' },
  scotiabank: { credit: 'scotia-puntos', debit: 'scotiabank-debito' },
  brou: { credit: 'brou-recompensa', debit: 'brou-debito' },
  oca: { credit: 'oca-oca-blue', debit: 'oca-blue' },
  prex: { debit: 'prex' },
  mercadopago: { debit: 'mercado-pago' },
  anda: { credit: 'tarjeta-anda' },
  // clubelpais: la Tarjeta Club El País no está rankeada en ninguna de las dos páginas.
}

/** Nombre visible del banco, o el id si Bankos dejara de cubrirlo. */
export function bankosBankName(bankId: string): string {
  return BANKOS_BANKS.find(b => b.id === bankId)?.name ?? bankId
}

/**
 * Deep link al mapa con las tarjetas de un banco ya elegidas.
 *
 * `type` acota a crédito o débito (la página de crédito no debería preseleccionar el débito del
 * mismo banco). Si el banco no tiene ese tipo en el catálogo se cae al banco completo, que es lo
 * que el mapa sabe resolver. `category` (opcional) deja el mapa filtrado en ese rubro.
 */
export function bankosMapPath(
  bankId: string,
  type?: BankosCard['type'],
  category?: string,
  tierText?: string
): string {
  const base = '/descuentos-con-tarjeta-uruguay'
  const hasType = type && BANKOS_CARDS.some(c => c.bankId === bankId && c.type === type)
  const tipo = hasType ? `&tipo=${type === 'credit' ? 'credito' : 'debito'}` : ''
  // `categoria` es el rubro tal como lo nombra Bankos ("Heladerías"): el mapa lo lee igual que
  // el enlace de la página de rubro y deja el mapa en ese rubro con las tarjetas ya elegidas.
  const categoria = category ? `&categoria=${encodeURIComponent(category)}` : ''
  // `tramo` deja sólo las marcas con ESE texto del emisor: «Ver los locales en el mapa» debajo de
  // «25 % con Black» abría todos los locales del banco (20/12/2026).
  const tramo = type && tierText?.trim() ? `&tramo=${bankosTierParam(bankId, type, tierText)}` : ''
  return `${base}?banco=${bankId}${tipo}${categoria}${tramo}`
}

/** Un tramo del emisor: las marcas en las que publica exactamente el mismo texto. */
export interface BankosTierRef {
  bankId: string
  kind: BankosCard['type']
  /** `bankosTierKey` del texto. */
  key: string
}

/**
 * Huella corta y estable del texto de un tramo (FNV-1a de 32 bits, en base 36): el texto entero
 * —a veces 200 caracteres con comillas y porcentajes— no entra prolijo en una URL, y la huella
 * se puede calcular igual de los dos lados sin pedirle nada al servidor. Espacios repetidos y
 * mayúsculas no cuentan: son el mismo texto.
 */
export function bankosTierKey(text: string): string {
  const clean = text.trim().replace(/\s+/g, ' ').toLowerCase()
  let hash = 0x811c9dc5
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(36)
}

/** `itau.credito.1x2y3z`: emisor, medio de pago y huella, en una sola palabra de la URL. */
export function bankosTierParam(bankId: string, kind: BankosCard['type'], text: string): string {
  return `${bankId}.${kind === 'credit' ? 'credito' : 'debito'}.${bankosTierKey(text)}`
}

/** El tramo de `?tramo=`, o null si no se entiende o el emisor no existe. */
export function bankosTierFromParam(raw: string): BankosTierRef | null {
  const match = /^([a-z0-9]+)\.(credito|debito)\.([0-9a-z]{1,8})$/.exec(raw.trim().toLowerCase())
  if (!match || !BANKOS_BANKS.some(b => b.id === match[1])) return null
  return { bankId: match[1]!, kind: match[2] === 'credito' ? 'credit' : 'debit', key: match[3]! }
}

/**
 * ¿Alguna de estas tarjetas recibe ese tramo? La del mismo emisor y el mismo tipo; un emisor con una
 * sola tarjeta en el catálogo (Prex, ANDA, Mercado Pago, Club El País) la recibe con cualquier tipo,
 * porque el catálogo cuenta su único medio de pago como crédito.
 *
 * Sin una de esas tarjetas el tramo no se puede mirar: la página lo leía como «ese texto ya no
 * figura» (con OCA ya fuera de la selección) o filtraba la lista a cero.
 */
export function bankosTierCovered(tier: BankosTierRef, cardIds: readonly string[]): boolean {
  const issuer = BANKOS_CARDS.filter(c => c.bankId === tier.bankId)
  const fitting = issuer.length > 1 ? issuer.filter(c => c.type === tier.kind) : issuer
  return fitting.some(c => cardIds.includes(c.id))
}

/**
 * `?tipo=credito|debito` → tipo de tarjeta; cualquier otra cosa es "el banco entero".
 *
 * Acepta el array que arma vue-router cuando el parámetro viene repetido (`?tipo=a&tipo=b`): se
 * queda con el primero, igual que hace el resto de la página con `?banco=`.
 */
export function bankosTypeFromQuery(value: unknown): BankosCard['type'] | undefined {
  const raw = Array.isArray(value) ? value[0] : value
  const v = String(raw ?? '')
    .trim()
    .toLowerCase()
  if (v === 'credito' || v === 'crédito' || v === 'credit') return 'credit'
  if (v === 'debito' || v === 'débito' || v === 'debit') return 'debit'
  return undefined
}

/**
 * El nombre de la estrella de favorito de un local. Fijo, porque el estado lo dice `aria-pressed`:
 * «Quitar X de favoritos, presionado» se leía como una orden. Con el lugar, porque las sucursales
 * de una cadena eran cinco «Guardar Farmacia San Roque en favoritos» iguales seguidos (21/12/2026).
 */
export function favoriteButtonLabel(brandName: string, place?: string | null): string {
  const where = place?.trim()
  return `Favorito: ${brandName}${where ? `, ${where}` : ''}`
}

/**
 * El aviso del mapa vacío en el teléfono. La pista «Con otras tarjetas sí» vive en la lista: sin
 * nombrarla acá, quien busca «zapatería» con Itaú ve un mapa vacío y no se entera de que OCA tiene
 * cinco (21/12/2026). `elsewhereTotal` es lo que contestó /api/bankos/brand-search.
 */
export function mapEmptyLabel(elsewhereTotal: number): string {
  if (elsewhereTotal <= 0) return 'Ningún comercio con estos filtros · Ver por qué'
  const brands =
    elsewhereTotal === 1 ? '1 marca' : `${elsewhereTotal.toLocaleString('es-UY')} marcas`
  return `Con tus tarjetas no · Con otras: ${brands}`
}
