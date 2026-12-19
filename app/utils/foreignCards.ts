// Beneficios para tarjetas emitidas FUERA de Uruguay (`/descuentos-tarjetas-extranjeras-uruguay`).
//
// Van aparte del buscador de descuentos a propósito: esa página pregunta «¿qué tarjeta uruguaya
// tenés?», y acá el que lee es un visitante con la tarjeta de su país. Dos cosas distintas en la
// misma página y nunca mezcladas: lo que da un banco (hoy Scotiabank, a sus clientes de otros
// países, en restaurantes de acá) y lo que da el Estado (el IVA cero de temporada a no residentes).
//
// La lista de comercios sale del bloque `foreignProducts` del snapshot diario de Tengui
// (`kinguisnapshots`), crudo como lo publica la fuente. Este módulo es puro: lo normaliza con
// precisión sobre recall — una oferta sin banco conocido, sin porcentaje o sin un producto
// extranjero declarado no se publica, y lo que la fuente no dice (días, fecha de fin) queda en
// null, nunca en «todos los días» ni en «sin vencimiento».
import { departmentOfLocation, canonicalDepartment } from './alertDepartments'
import type { FaqItem } from './faqAnswers'
import { IVA_RULES, type SeasonalWindow } from './ivaStatus'

export const FOREIGN_CARDS_PATH = '/descuentos-tarjetas-extranjeras-uruguay'

/**
 * Lo que el banco publica sobre su programa, leído por una persona en su sitio. La lista de
 * comercios viene de Tengui; esto dice quién puede usarla y dónde están las bases.
 */
export interface ForeignCardProgram {
  bankId: string
  bankName: string
  /** Los países que el banco nombra para los beneficios EN URUGUAY. */
  countries: string[]
  /** Cómo llama el banco a las tarjetas alcanzadas; no publica cuáles son. */
  cardsLabel: string
  url: string
  /** Dónde manda el banco a leer las bases, por país emisor. */
  bases: { country: string; url: string }[]
  /** Día de la lectura, AAAA-MM-DD. */
  checkedOn: string
}

export const FOREIGN_CARD_PROGRAMS: ForeignCardProgram[] = [
  {
    bankId: 'scotia',
    bankName: 'Scotiabank',
    countries: ['Chile', 'Perú', 'México'],
    cardsLabel: 'tarjetas seleccionadas',
    url: 'https://www.scotiabank.com.uy/Personas/Tarjetas/Beneficios/beneficios-internacionales',
    bases: [
      {
        country: 'Chile',
        url: 'https://www.scotiarewards.cl/scclubfront/categoria/platosycomida/rutainternacional',
      },
      {
        country: 'Perú',
        url: 'https://www.scotiabank.com.pe/Personas/beneficios/programas/beneficios-internacionales',
      },
      { country: 'México', url: 'https://www.scotiabank.com.mx/' },
    ],
    checkedOn: '2026-12-19',
  },
]

export const foreignProgramFor = (bankId: string): ForeignCardProgram | null =>
  FOREIGN_CARD_PROGRAMS.find(program => program.bankId === bankId) ?? null

/**
 * El IVA cero de temporada a no residentes: qué operaciones alcanza y con qué norma. Las FECHAS no
 * están acá: salen de `IVA_RULES.seasonalWindows` (utils/ivaStatus.ts), la misma ventana que usa
 * /retirar-efectivo-uruguay, para que las dos páginas no puedan decir cosas distintas.
 */
export const TOURIST_VAT = {
  /** Decreto que fija el régimen y las operaciones (art. 1). */
  regimeDecree: '279/024',
  regimeUrl: 'https://www.impo.com.uy/bases/decretos/279-2024',
  /** Operaciones del art. 1, literales A a D. */
  operations: [
    'Restaurantes, bares, cafeterías, confiterías y similares.',
    'Comidas en hoteles y otros alojamientos, cuando no son parte del hospedaje.',
    'Catering y servicios para fiestas y eventos.',
    'Alquiler de autos sin chofer.',
  ],
  /** 22 puntos de IVA sobre un precio que ya los incluye: 22 ÷ 122. */
  discountOnTotalPct: 18.03,
  checkedOn: '2026-12-19',
} as const

/** Dirección de IMPO de un decreto «271/026» → …/decretos/271-2026. */
export function decreeUrl(decree: string): string | null {
  const match = /^(\d{1,4})\/0?(\d{2})$/.exec(decree.trim())
  return match ? `https://www.impo.com.uy/bases/decretos/${match[1]}-20${match[2]}` : null
}

// ---------------------------------------------------------------------------
// La lista de comercios
// ---------------------------------------------------------------------------

export interface ForeignCardProduct {
  id: string
  bankId: string
  /** Como lo nombra la fuente: «Tarjetas seleccionadas», «Visa crédito». */
  label: string
  /** Países emisores según la fuente, por nombre. */
  countries: string[]
}

export interface ForeignPlace {
  address: string
  department: string | null
}

export interface ForeignOffer {
  id: string
  bankId: string
  productIds: string[]
  percentage: number
  /** El titular de la fuente, tal cual. */
  text: string | null
  /** Días ISO (1 = lunes … 7 = domingo); null = la fuente no dice qué días rige. */
  days: number[] | null
  startsAt: string | null
  /** null = la fuente no publica fecha de fin (no es «sin vencimiento»). */
  endsAt: string | null
  /** «Punta del Este»: el beneficio vale en esa zona, no en todos los locales de la marca. */
  scope: string | null
}

export interface ForeignMerchant {
  id: string
  name: string
  /** «Restaurantes», «Sushi y asiática»… lo más específico que dé la fuente. */
  kind: string | null
  departments: string[]
  /** Sólo los locales donde vale el beneficio; vacío si la fuente no los ubica. */
  places: ForeignPlace[]
  offers: ForeignOffer[]
  /** El mayor porcentaje entre sus ofertas vigentes. */
  best: number
}

export interface ForeignCardsData {
  products: ForeignCardProduct[]
  merchants: ForeignMerchant[]
}

export interface ForeignCardsResponse extends ForeignCardsData {
  /** Estado del snapshot de Tengui: ok, stale, expired, missing o error. */
  state: string
  generatedAt: string | null
  /** Hoy en Montevideo, AAAA-MM-DD: contra esto se filtró lo vencido. */
  today: string
}

const COUNTRY_NAMES: Record<string, string> = {
  AR: 'Argentina',
  BB: 'Barbados',
  BR: 'Brasil',
  BS: 'Bahamas',
  CL: 'Chile',
  DO: 'República Dominicana',
  JM: 'Jamaica',
  KY: 'Islas Caimán',
  MX: 'México',
  PE: 'Perú',
  TC: 'Islas Turcas y Caicos',
  TT: 'Trinidad y Tobago',
}

const DAY_NUMBER: Record<string, number> = {
  lun: 1,
  mar: 2,
  mie: 3,
  jue: 4,
  vie: 5,
  sab: 6,
  dom: 7,
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
const isoDay = (value: unknown): string | null => (ISO_DAY.test(text(value)) ? text(value) : null)

/** Minúsculas y sin tildes, para comparar una zona con una dirección. */
const bare = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()

/**
 * «la La Barra» → «La Barra»; «del Punta del Este» → «Punta del Este». La fuente arma el alcance
 * recortando una frase y a veces deja la preposición pegada. Sólo saca palabras en MINÚSCULA: el
 * «La» de «La Barra» es parte del nombre.
 */
export function cleanScope(value: unknown): string | null {
  const scope = text(value).replace(/^(?:(?:en|de|del|la|el|los|las)\s+)+/, '')
  return scope || null
}

function parseDays(value: unknown): number[] | null {
  const days = [...new Set(list(value).map(day => DAY_NUMBER[bare(text(day))]))]
    .filter((day): day is number => typeof day === 'number')
    .sort((a, b) => a - b)
  return days.length ? days : null
}

function parseProducts(raw: unknown): ForeignCardProduct[] {
  const products: ForeignCardProduct[] = []
  for (const item of list(raw)) {
    const row = record(item)
    const id = text(row.id)
    const bankId = text(row.banco)
    if (!id || !bankId) continue
    products.push({
      id,
      bankId,
      label: text(row.nombre) || 'Tarjetas emitidas en el exterior',
      countries: list(row.paises)
        .map(code => COUNTRY_NAMES[text(code).toUpperCase()])
        .filter((name): name is string => !!name),
    })
  }
  return products
}

function parseOffer(raw: unknown, productIds: Set<string>, today: string): ForeignOffer | null {
  const row = record(raw)
  const bankId = text(row.banco)
  const percentage = Number(row.pct)
  if (!bankId || !Number.isFinite(percentage) || percentage <= 0 || percentage > 100) return null
  // Tiene que nombrar un producto extranjero conocido: sin eso no se sabe a quién le toca.
  const named = new Set<string>()
  for (const level of list(row.niveles)) {
    for (const product of list(record(level).productos)) {
      if (productIds.has(text(product))) named.add(text(product))
    }
  }
  if (!named.size) return null
  const endsAt = isoDay(row.hasta)
  if (endsAt && endsAt < today) return null
  return {
    id: text(row.id) || `${bankId}:${percentage}`,
    bankId,
    productIds: [...named],
    percentage,
    text: text(row.titular) || null,
    days: parseDays(row.dias),
    startsAt: isoDay(row.inicio),
    endsAt,
    scope: cleanScope(row.sucursal),
  }
}

function parsePlaces(raw: unknown, scopes: (string | null)[]): ForeignPlace[] {
  // Con alcance en TODAS las ofertas sólo cuentan los locales cuya dirección lo nombra: La Pasiva
  // tiene locales en todo el país y el beneficio es el de Punta del Este.
  const wanted = scopes.every(Boolean) ? scopes.map(scope => bare(scope as string)) : null
  const places: ForeignPlace[] = []
  const seen = new Set<string>()
  for (const item of list(raw)) {
    const row = record(item)
    const address = text(row.direccion)
    if (!address || seen.has(address)) continue
    if (wanted && !wanted.some(scope => bare(address).includes(scope))) continue
    seen.add(address)
    const lng = Number(row.lng)
    const lat = Number(row.lat)
    places.push({
      address,
      department: departmentOfLocation({
        address,
        location: Number.isFinite(lng) && Number.isFinite(lat) ? { coordinates: [lng, lat] } : null,
      }),
    })
  }
  return places
}

/**
 * El bloque crudo de la fuente → lo que se publica. `today` (AAAA-MM-DD, Montevideo) saca las
 * ofertas vencidas. Nunca lanza: una forma inesperada da una lista vacía.
 */
export function normalizeForeignCards(raw: unknown, options: { today: string }): ForeignCardsData {
  const block = record(raw)
  const products = parseProducts(block.productos)
  const productIds = new Set(products.map(product => product.id))
  const merchants: ForeignMerchant[] = []
  const usedProducts = new Set<string>()
  for (const item of list(block.comercios)) {
    const row = record(item)
    const name = text(row.nombre)
    if (!name) continue
    const offers = list(row.ofertas)
      .map(offer => parseOffer(offer, productIds, options.today))
      .filter((offer): offer is ForeignOffer => !!offer)
    if (!offers.length) continue
    for (const offer of offers) for (const id of offer.productIds) usedProducts.add(id)
    const places = parsePlaces(
      row.sucursales,
      offers.map(offer => offer.scope)
    )
    const departments = new Set<string>()
    for (const place of places) if (place.department) departments.add(place.department)
    if (!departments.size) {
      for (const value of list(row.departamentos)) {
        const department = canonicalDepartment(value)
        if (department) departments.add(department)
      }
    }
    const kinds = [...list(row.etiquetas), ...list(row.subrubros), row.subrubro].map(text)
    merchants.push({
      id: text(row.id) || bare(name),
      name,
      kind: kinds.find(Boolean) ?? null,
      departments: [...departments].sort((a, b) => a.localeCompare(b, 'es')),
      places,
      offers,
      best: Math.max(...offers.map(offer => offer.percentage)),
    })
  }
  merchants.sort((a, b) => a.name.localeCompare(b.name, 'es'))
  return {
    // Un producto sin ningún comercio vigente no se publica: no hay nada que decir de él.
    products: products.filter(product => usedProducts.has(product.id)),
    merchants,
  }
}

const DAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados', 'domingos']

/** «Todos los días», «Lunes y martes», o que la fuente no lo dice. */
export function foreignDaysLabel(days: number[] | null): string {
  if (!days) return 'No confirma qué días rige'
  if (days.length === 7) return 'Todos los días'
  const names = days.map(day => DAY_NAMES[day - 1]).filter(Boolean) as string[]
  const joined =
    names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}` : names[0]!
  return joined.charAt(0).toUpperCase() + joined.slice(1)
}

/** Una fila de la tabla: una oferta de un comercio. Dos ofertas del mismo comercio son dos filas. */
export interface ForeignOfferRow {
  id: string
  name: string
  kind: string
  where: string
  addresses: string[]
  department: string
  percentage: number
  days: string
  validity: string
  /** Para ordenar por vencimiento; sin fecha de fin va al final. */
  endsAtValue: number | null
}

/** «Hasta el 31 de marzo de 2027», «Desde el … hasta el …» si todavía no empezó, o que no se publica. */
export function foreignValidityLabel(offer: ForeignOffer, today: string): string {
  const from =
    offer.startsAt && offer.startsAt > today ? `Desde el ${fullDayLabel(offer.startsAt)}` : ''
  if (!offer.endsAt)
    return from ? `${from}, sin fecha de fin publicada` : 'Sin fecha de fin publicada'
  return from
    ? `${from} hasta el ${fullDayLabel(offer.endsAt)}`
    : `Hasta el ${fullDayLabel(offer.endsAt)}`
}

export function foreignOfferRows(merchants: ForeignMerchant[], today: string): ForeignOfferRow[] {
  return merchants.flatMap(merchant =>
    merchant.offers.map(offer => ({
      id: `${merchant.id}:${offer.id}`,
      name: merchant.name,
      kind: merchant.kind ?? '',
      where: offer.scope ?? '',
      addresses: merchant.places.map(place => place.address),
      department: merchant.departments.join(', '),
      percentage: offer.percentage,
      days: foreignDaysLabel(offer.days),
      validity: foreignValidityLabel(offer, today),
      endsAtValue: offer.endsAt ? Date.parse(offer.endsAt) : null,
    }))
  )
}

// ---------------------------------------------------------------------------
// Textos de la página
// ---------------------------------------------------------------------------

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'setiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

/**
 * «2026-11-15» → «15 de noviembre de 2026», siempre con el año. Sin Intl: el texto tiene que ser
 * el mismo en el servidor y en el navegador.
 */
export function fullDayLabel(isoDay: string): string {
  const [year, month, day] = isoDay.slice(0, 10).split('-').map(Number) as [number, number, number]
  return `${day} de ${MONTHS[month - 1] ?? ''} de ${year}`
}

/**
 * Las preguntas, armadas con la ventana vigente de `IVA_RULES.seasonalWindows`: las fechas del
 * texto no pueden quedar distintas de las del estado en vivo.
 */
export function foreignCardsFaqs(window: {
  start: string
  end: string
  decree: string
}): FaqItem[] {
  const from = fullDayLabel(window.start)
  const to = fullDayLabel(window.end)
  const program = FOREIGN_CARD_PROGRAMS[0]!
  const countries = `${program.countries.slice(0, -1).join(', ')} y ${program.countries.at(-1)}`
  return [
    {
      id: 'tarjetas-extranjeras-que-descuentos',
      question: '¿Qué descuentos tengo en Uruguay con una tarjeta extranjera?',
      answer: `Dos, de distinto origen. Si no residís en Uruguay y pagás con una tarjeta de débito o crédito emitida en otro país, del ${from} al ${to} no pagás IVA en restaurantes, bares, catering, servicios para eventos y alquiler de autos sin chofer (Decreto ${window.decree}). Aparte, algunos bancos les dan descuentos propios a sus clientes de otros países: hoy ${program.bankName}, con sus ${program.cardsLabel} de ${countries}, en restaurantes de Uruguay.`,
    },
    {
      id: 'tarjetas-extranjeras-cuanto-baja',
      question: '¿Cuánto baja la cuenta con el IVA cero?',
      answer:
        'El IVA de esos servicios es 22 %. Sacarlo de un precio que ya lo incluye es 22 dividido 122: la cuenta baja 18,03 %. Para los comercios del literal E del artículo 66 del Título 4 del Texto Ordenado 2023, el Decreto 279/024 fija directamente un descuento de 18,03 % sobre el importe total.',
    },
    {
      id: 'tarjetas-extranjeras-tramite',
      question: '¿Tengo que hacer algún trámite para el IVA cero?',
      answer:
        'No hay trámite de devolución. El Decreto 279/024 lo instrumenta en la misma forma y condiciones que la reducción general de IVA con tarjeta (Decreto 537/005): tenés que pagar con la tarjeta emitida en el exterior. Pagando en efectivo no corre.',
    },
    {
      id: 'tarjetas-extranjeras-que-tarjetas',
      question: `¿Qué tarjetas de ${program.bankName} tienen el descuento?`,
      answer: `${program.bankName} Uruguay lo publica para clientes de ${program.bankName} ${countries} con «${program.cardsLabel}», y remite a las bases del banco de cada país. Qué tarjeta entra lo define el banco que la emitió: confirmalo con el tuyo antes de viajar.`,
    },
    {
      id: 'tarjetas-extranjeras-se-suman',
      question: '¿El descuento del banco se suma al IVA cero?',
      answer:
        'No lo sabemos: ninguna de las dos fuentes lo dice. El IVA cero lo fija un decreto y el descuento lo da el banco a sus clientes, cada uno con sus condiciones. Preguntale a tu banco cómo liquida el descuento antes de contar con los dos en la misma cuenta.',
    },
    {
      id: 'tarjetas-extranjeras-tarjeta-uruguaya',
      question: 'Tengo una tarjeta uruguaya, ¿me sirve esta página?',
      answer:
        'No. Estos beneficios son para tarjetas emitidas en otros países. Los descuentos de las tarjetas uruguayas, por banco, rubro y zona, están en el buscador de descuentos con tarjeta.',
    },
  ]
}

export const FOREIGN_CARDS_RELATED = [
  { to: '/descuentos-con-tarjeta-uruguay', label: 'Descuentos con tarjetas uruguayas, en el mapa' },
  { to: '/descuento-de-iva-con-tarjeta-uruguay', label: 'Descuento de IVA con tarjeta' },
  {
    to: '/guias/devolucion-iva-turistas-uruguay',
    label: 'Devolución de IVA en compras (Tax Free)',
  },
  { to: '/retirar-efectivo-uruguay', label: 'Sacar efectivo en Uruguay con tarjeta extranjera' },
] as const

export interface ForeignCardsSource {
  label: string
  publisher: string
  url: string
}

/** Las fuentes de la página. La del decreto de temporada sale de la ventana vigente. */
export function foreignCardsSources(window: { decree: string }): ForeignCardsSource[] {
  const program = FOREIGN_CARD_PROGRAMS[0]!
  const seasonal = decreeUrl(window.decree)
  return [
    ...(seasonal
      ? [
          {
            label: `Decreto N° ${window.decree}: la reducción total de IVA de esta temporada`,
            publisher: 'IMPO',
            url: seasonal,
          },
        ]
      : []),
    {
      label: `Decreto N° ${TOURIST_VAT.regimeDecree}: operaciones alcanzadas y condiciones`,
      publisher: 'IMPO',
      url: TOURIST_VAT.regimeUrl,
    },
    {
      label: 'Beneficios Internacionales',
      publisher: `${program.bankName} Uruguay`,
      url: program.url,
    },
    {
      label: 'Tengui, de donde sale la lista de comercios',
      publisher: 'tengui.app',
      url: 'https://tengui.app',
    },
  ]
}

// ---------------------------------------------------------------------------
// El estado del IVA cero en un día dado
// ---------------------------------------------------------------------------

export interface SeasonalVatState {
  /** La ventana de la que habla la página: la vigente, la que viene o la última. */
  window: SeasonalWindow
  active: boolean
  /** La ventana todavía no empezó. */
  upcoming: boolean
}

/**
 * Qué decir del IVA cero un día `today` (AAAA-MM-DD): la ventana vigente; si no hay, la próxima ya
 * decretada; si tampoco, la última que hubo. Nunca inventa una temporada que no tiene decreto.
 */
export function seasonalVatWindow(
  today: string,
  windows: readonly SeasonalWindow[] = IVA_RULES.seasonalWindows
): SeasonalVatState {
  const sorted = [...windows].sort((a, b) => a.start.localeCompare(b.start))
  const current = sorted.find(window => window.start <= today && today <= window.end)
  if (current) return { window: current, active: true, upcoming: false }
  const next = sorted.find(window => window.start > today)
  if (next) return { window: next, active: false, upcoming: true }
  return { window: sorted[sorted.length - 1]!, active: false, upcoming: false }
}
