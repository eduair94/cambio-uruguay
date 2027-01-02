/**
 * Lo que dice el texto de un aviso (classes/advertfacts): cómo se paga y lo que promete quien vende o
 * alquila. Acá vive lo que el app necesita para validarlo, filtrarlo y mostrarlo, igual en autos,
 * motos, viviendas, terrenos y alquileres.
 */
import {
  ADVERT_CLAIMS,
  type AdvertAmount,
  type AdvertClaim,
  type AdvertFacts,
  type AdvertFinancing,
  type FinancingPlan,
  type WorksPlan,
} from './advertFactsPublic'

export type { AdvertClaim, AdvertFacts } from './advertFactsPublic'

export const ADVERT_CLAIM_LABELS: Record<AdvertClaim, string> = {
  financia: 'Ofrece financiación',
  financia_banco: 'Financia con banco',
  financia_casa: 'Financia quien vende',
  sin_entrega: 'Sin entrega inicial',
  clearing: 'Aunque estés en el Clearing',
  solo_cedula: 'Sólo con la cédula',
  pagos_en_obra: 'Pagos durante la obra',
  no_financia: 'Sólo al contado',
  no_banco: 'No acepta crédito de banco',
  permuta: 'Acepta permuta',
  no_permuta: 'No acepta permuta',
  negociable: 'Precio conversable',
  unico_dueno: 'Único dueño',
  service_oficial: 'Services en el oficial',
  service_al_dia: 'Services hechos',
  garantia_fabrica: 'Garantía de fábrica',
  garantia: 'Con garantía',
  descuenta_iva: 'Descuenta IVA',
  listo_transferir: 'Listo para transferir',
  con_renta: 'Se vende con inquilino',
  vivienda_promovida: 'Vivienda promovida',
  a_estrenar: 'A estrenar',
  a_reciclar: 'Para reciclar',
  al_frente: 'Al frente',
  planta_baja: 'En una sola planta o planta baja',
  por_escalera: 'Se sube por escalera',
  vista_mar: 'Con vista al mar',
  estudiantes: 'Para estudiantes',
  servicios_incluidos: 'Incluye agua, luz o internet',
  contrato_1_ano: 'Contrato de un año o menos',
}

/** Qué se puede pedir en cada directorio: cómo se paga, y el resto de lo que dice el aviso. */
export interface AdvertFilterClaims {
  pay: readonly AdvertClaim[]
  says: readonly AdvertClaim[]
}
const CREDIT: readonly AdvertClaim[] = [
  'financia',
  'financia_banco',
  'financia_casa',
  'sin_entrega',
  'clearing',
  'solo_cedula',
]
export const CAR_ADVERT_CLAIMS: AdvertFilterClaims = {
  pay: [...CREDIT, 'permuta'],
  says: [
    'unico_dueno',
    'service_oficial',
    'service_al_dia',
    'garantia_fabrica',
    'garantia',
    'listo_transferir',
    'descuenta_iva',
    'negociable',
  ],
}
/** «Único dueño» ya es un interruptor de ese directorio. */
export const MOTO_ADVERT_CLAIMS: AdvertFilterClaims = {
  pay: [...CREDIT, 'permuta'],
  says: ['service_oficial', 'service_al_dia', 'garantia', 'listo_transferir', 'negociable'],
}
export const SALE_ADVERT_CLAIMS: AdvertFilterClaims = {
  pay: ['financia', 'financia_banco', 'financia_casa', 'pagos_en_obra', 'permuta'],
  says: [
    'con_renta',
    'vivienda_promovida',
    'a_estrenar',
    'a_reciclar',
    'al_frente',
    'planta_baja',
    'vista_mar',
    'negociable',
  ],
}
export const RENTAL_ADVERT_CLAIMS: readonly AdvertClaim[] = [
  'servicios_incluidos',
  'contrato_1_ano',
  'estudiantes',
  'a_estrenar',
  'al_frente',
  'planta_baja',
  'vista_mar',
]
export const advertFilterList = ({ pay, says }: AdvertFilterClaims): AdvertClaim[] => [
  ...pay,
  ...says,
]

/** Tope de la entrega en la URL: lo que se paga de entrada, en dólares. */
export const ADVERT_ENTRY_MAX = 500_000

// ── Validar ─────────────────────────────────────────────────────────────────

type Raw = Record<string, unknown>
const isRaw = (value: unknown): value is Raw => !!value && typeof value === 'object'
const num = (value: unknown, min: number, max: number): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : null
const flag = (value: unknown): boolean | null => (typeof value === 'boolean' ? value : null)

export const advertClaimsRow = (value: unknown): AdvertClaim[] =>
  Array.isArray(value) ? ADVERT_CLAIMS.filter(claim => value.includes(claim)) : []

const amountRow = (value: unknown): AdvertAmount | null => {
  if (!isRaw(value)) return null
  const amount = num(value.amount, 1, 100_000_000)
  return amount === null ? null : { amount, currency: value.currency === 'UYU' ? 'UYU' : 'USD' }
}
const planRow = (value: unknown): FinancingPlan | null =>
  isRaw(value)
    ? {
        fundedPct: num(value.fundedPct, 1, 100),
        downPct: num(value.downPct, 1, 99),
        down: amountRow(value.down),
        months: num(value.months, 1, 480),
        instalment: amountRow(value.instalment),
        clearing: flag(value.clearing),
        onlyId: value.onlyId === true ? true : null,
        entryUsd: num(value.entryUsd, 0, 100_000_000),
      }
    : null
const worksRow = (value: unknown): WorksPlan | null => {
  if (!isRaw(value)) return null
  const reservePct = num(value.reservePct, 0, 100)
  const commitmentPct = num(value.commitmentPct, 0, 100)
  const duringPct = num(value.duringPct, 0, 100)
  const deliveryPct = num(value.deliveryPct, 0, 100)
  return reservePct === null || commitmentPct === null || duringPct === null || deliveryPct === null
    ? null
    : { reservePct, commitmentPct, duringPct, deliveryPct }
}
function financingRow(value: unknown): AdvertFinancing | null {
  if (!isRaw(value)) return null
  const row: AdvertFinancing = {
    bank: planRow(value.bank),
    house: planRow(value.house),
    other: planRow(value.other),
    works: worksRow(value.works),
    entryUsd: num(value.entryUsd, 0, 100_000_000),
  }
  return row.bank || row.house || row.other || row.works ? row : null
}
/** El campo `advert` de una fila del catálogo, campo por campo. Sin nada que decir, null. */
export function advertFactsRow(value: unknown): AdvertFacts | null {
  if (!isRaw(value)) return null
  const says = advertClaimsRow(value.says)
  const financing = financingRow(value.financing)
  return says.length || financing ? { says, financing } : null
}

// ── Filtrar ─────────────────────────────────────────────────────────────────

/** Lo elegido, de la URL («financia,permuta») o de un menú (una lista), en el orden del directorio. */
export function advertClaimsOf(value: unknown, allowed: readonly AdvertClaim[]): AdvertClaim[] {
  const asked = Array.isArray(value)
    ? value
    : String(value ?? '')
        .slice(0, 300)
        .split(',')
  return allowed.filter(claim => asked.includes(claim))
}
/** La entrega máxima en dólares, también escrita «5.000» o «5,000». Sin una cifra positiva, null. */
export function advertEntryOf(value: unknown): number | null {
  const amount = Number(typeof value === 'string' ? value.replace(/[.,\s]/g, '') : value)
  return Number.isFinite(amount) && amount >= 1
    ? Math.min(Math.round(amount), ADVERT_ENTRY_MAX)
    : null
}
/** «Financia quien vende, acepta permuta y único dueño»: una sola frase. */
export function advertClaimsLabel(claims: readonly AdvertClaim[]): string {
  const labels = claims.map((claim, index) => {
    const label = ADVERT_CLAIM_LABELS[claim]
    return index ? label.charAt(0).toLowerCase() + label.slice(1) : label
  })
  const last = labels.pop() ?? ''
  return labels.length ? `${labels.join(', ')} y ${last}` : last
}

/**
 * Lo que sólo ofrece quien vende. Con uno de éstos elegido, la entrega es la de su crédito: el banco
 * financia el 100 % en casi todas las automotoras, y «hasta US$ 3.000» dejaba pasar a todas.
 */
const SELLER_CREDIT: readonly AdvertClaim[] = ['financia_casa', 'clearing', 'solo_cedula']
const asksSeller = (claims: readonly AdvertClaim[]) =>
  claims.some(claim => SELLER_CREDIT.includes(claim))

/** Las condiciones de Mongo sobre la fila: el aviso dice TODO lo elegido y pide hasta esa entrega. */
export function advertFactsMatch(
  claims: readonly AdvertClaim[],
  entryMax: number | null
): Array<Record<string, unknown>> {
  const conditions: Array<Record<string, unknown>> = []
  if (claims.length) conditions.push({ 'advert.says': { $all: [...claims] } })
  if (entryMax !== null) {
    const upTo = { $type: 'number', $lte: entryMax }
    conditions.push(
      asksSeller(claims)
        ? {
            $or: [
              { 'advert.financing.house.entryUsd': upTo },
              { 'advert.financing.other.entryUsd': upTo },
            ],
          }
        : { 'advert.financing.entryUsd': upTo }
    )
  }
  return conditions
}

/** Lo mismo sobre una fila en memoria (terrenos). */
export function advertEntryFits(
  facts: AdvertFacts | null | undefined,
  entryMax: number,
  claims: readonly AdvertClaim[] = []
): boolean {
  const financing = facts?.financing
  const entries = asksSeller(claims)
    ? [financing?.house?.entryUsd, financing?.other?.entryUsd]
    : [financing?.entryUsd]
  return entries.some(entry => typeof entry === 'number' && entry <= entryMax)
}

// ── Mostrar ─────────────────────────────────────────────────────────────────

const money = ({ amount, currency }: AdvertAmount): string =>
  `${currency === 'USD' ? 'US$' : '$'}\u00A0${Math.round(amount).toLocaleString('es-UY')}`
const usd = (amount: number): string => money({ amount, currency: 'USD' })

export const advertEntryCapLabel = (entryMax: number): string => `Entrega hasta ${usd(entryMax)}`

export interface AdvertPlanView {
  id: 'house' | 'bank' | 'other' | 'works'
  title: string
  facts: Array<{ label: string; value: string }>
  /** Alguna cifra es una cuenta sobre el precio, no lo que escribió el vendedor. */
  estimated: boolean
}
const PLAN_TITLES = {
  house: 'Con quien vende',
  bank: 'Con un banco',
  other: 'En cuotas',
  works: 'Mientras se construye',
} as const

/** «US$ 5.000», «50 % (≈ US$ 4.750)», «Sin entrega»: la entrega como la dice el aviso. */
function entryText(plan: FinancingPlan): string | null {
  if (plan.down) return money(plan.down)
  if (plan.fundedPct === 100) return 'Sin entrega'
  const worked = plan.entryUsd ? `≈\u00A0${usd(plan.entryUsd)}` : ''
  if (plan.downPct !== null)
    return worked ? `${plan.downPct}\u00A0% (${worked})` : `${plan.downPct}\u00A0%`
  return worked || null
}
function planView(id: 'house' | 'bank' | 'other', plan: FinancingPlan): AdvertPlanView | null {
  const facts: AdvertPlanView['facts'] = []
  const add = (label: string, value: string | null) => value && facts.push({ label, value })
  add('Entrega', entryText(plan))
  add('Financia hasta', plan.fundedPct === null ? null : `${plan.fundedPct}\u00A0%`)
  add('Plazo máximo', plan.months === null ? null : `${plan.months}\u00A0cuotas`)
  add('Cuota desde', plan.instalment && money(plan.instalment))
  add(
    'Clearing',
    plan.clearing === null ? null : plan.clearing ? 'Aceptan si estás' : 'Piden no estar'
  )
  add('Qué piden', plan.onlyId ? 'Sólo la cédula' : null)
  const estimated = !plan.down && plan.fundedPct !== 100 && !!plan.entryUsd
  return facts.length ? { id, title: PLAN_TITLES[id], facts, estimated } : null
}
function worksView(works: WorksPlan): AdvertPlanView {
  const facts = [
    ['Reserva', works.reservePct],
    ['Compromiso', works.commitmentPct],
    ['Durante la obra', works.duringPct],
    ['A la entrega', works.deliveryPct],
  ] as const
  return {
    id: 'works',
    title: PLAN_TITLES.works,
    facts: facts.flatMap(([label, pct]) => (pct ? [{ label, value: `${pct}\u00A0%` }] : [])),
    estimated: false,
  }
}
/** Cada forma de pagar en cuotas con sus cifras; la que el aviso sólo nombra va como dicho suelto. */
export function advertPlans(facts: AdvertFacts | null | undefined): AdvertPlanView[] {
  const financing = facts?.financing
  if (!financing) return []
  const { house, bank, other, works } = financing
  return [
    house && planView('house', house),
    bank && planView('bank', bank),
    other && planView('other', other),
    works && worksView(works),
  ].filter((plan): plan is AdvertPlanView => !!plan)
}

/** Lo que dice el texto de UN aviso de alquiler (classes/advertfacts, `RentalAdvertFacts`). */
export interface RentalAdvertSaid {
  says: AdvertClaim[]
  terms: { contractMonths: number | null; depositMonths: number | null }
}
export function rentalAdvertRow(value: unknown): RentalAdvertSaid | null {
  if (!isRaw(value)) return null
  const says = advertClaimsRow(value.says)
  const raw = isRaw(value.terms) ? value.terms : {}
  const terms = {
    contractMonths: num(raw.contractMonths, 1, 120),
    depositMonths: num(raw.depositMonths, 1, 24),
  }
  return says.length || terms.contractMonths || terms.depositMonths ? { says, terms } : null
}
/** El contrato y el depósito con su rótulo. Varios avisos que no coinciden no dicen ninguno. */
export function rentalAdvertTerms(
  adverts: ReadonlyArray<RentalAdvertSaid | null | undefined>
): Array<{ label: string; value: string }> {
  const agreed = (key: keyof RentalAdvertSaid['terms']) => {
    const values = new Set(adverts.map(advert => advert?.terms[key]).filter(Boolean))
    return values.size === 1 ? [...values][0]! : null
  }
  const contract = agreed('contractMonths')
  const deposit = agreed('depositMonths')
  const months = (count: number) => `${count}\u00A0${count === 1 ? 'mes' : 'meses'}`
  return [
    ...(contract ? [{ label: 'Contrato', value: months(contract) }] : []),
    ...(deposit ? [{ label: 'Depósito', value: months(deposit) }] : []),
  ]
}
/** Lo que dice alguno de los avisos de una vivienda. */
export const rentalAdvertFacts = (
  adverts: ReadonlyArray<RentalAdvertSaid | null | undefined>
): AdvertFacts => ({
  says: advertClaimsRow(adverts.flatMap(advert => advert?.says ?? [])),
  financing: null,
})

/** Ya lo dice otro dicho más preciso. */
const IMPLIED: Partial<Record<AdvertClaim, AdvertClaim>> = {
  garantia: 'garantia_fabrica',
  service_al_dia: 'service_oficial',
}
/** Los dichos que no están ya en los planes de arriba, ni repiten a otro más preciso. */
export function advertSayings(
  facts: AdvertFacts | null | undefined,
  hidden: readonly AdvertClaim[] = []
): string[] {
  const says = facts?.says ?? []
  const shown = new Set(advertPlans(facts).map(plan => plan.id))
  return says
    .filter(claim => {
      if (hidden.includes(claim)) return false
      const narrower = IMPLIED[claim]
      if (narrower && says.includes(narrower)) return false
      if (claim === 'financia')
        return !shown.size && !says.includes('financia_banco') && !says.includes('financia_casa')
      if (claim === 'financia_banco') return !shown.has('bank')
      if (claim === 'financia_casa') return !shown.has('house')
      return !(
        claim === 'sin_entrega' ||
        claim === 'clearing' ||
        claim === 'solo_cedula' ||
        claim === 'pagos_en_obra'
      )
    })
    .map(claim => ADVERT_CLAIM_LABELS[claim])
}

/**
 * La financiación en una tarjeta: «sin entrega», «entrega desde US$ 4.750», «con banco». Con «≈» si la
 * cifra es una cuenta sobre el precio. Null si el aviso no ofrece.
 */
export function advertFinancingShort(facts: AdvertFacts | null | undefined): string | null {
  const says = facts?.says ?? []
  if (!says.includes('financia')) return null
  const financing = facts?.financing
  const entry = financing?.entryUsd
  if (entry === 0) return 'sin entrega'
  if (typeof entry === 'number') {
    const written = [financing?.house, financing?.bank, financing?.other].some(
      plan => plan?.down && plan.entryUsd === entry
    )
    return `entrega desde ${written ? '' : '≈\u00A0'}${usd(entry)}`
  }
  const bank = says.includes('financia_banco')
  const house = says.includes('financia_casa')
  if (bank && house) return 'con banco o con quien vende'
  return bank ? 'con banco' : house ? 'quien vende' : 'en cuotas'
}
