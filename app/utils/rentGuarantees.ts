// The rental guarantees a tenant can present in Uruguay, and how each one scores.
//
// WHY IT EXISTS. `/garantia-de-alquiler-uruguay` says which guarantees there are and what the State's
// one costs. Nobody said WHICH ONE SUITS YOU: it is the question r/uruguay repeats most about renting.
//
// THE SCORE IS NEVER TYPED. Every dimension comes from a fact below (a price in a simulator, a clause
// in a public page, a count over our own listings), so a fact that changes moves the ranking by itself.
//
// Where each kind of fact comes from, all of it read on RENT_GUARANTEES_VERIFIED_AT:
//   - price and requirements: the provider's own page or simulator. Porto, SURA, Mapfre… `basis` says
//     whether the price is published or is what brokers report; brokers were wrong in the two cases we
//     could check (they gave 80–90 % for Porto and 65–75 % for SBI; the simulators say 72 % and 50 %).
//     Every price of `corredores` is drawn with ≈ and named as such, wherever it appears.
//   - `adShare`: how many of our live rental listings that state a guarantee name this one.
//   - `reddit`: 572 threads (9.998 comments), one vote per person, owners left out. Classified with a
//     language model and checked by hand on a sample.
//   - what each one does with the Clearing: utils/rentClearing.ts, which cites the sources.
//
// PURE module: no Vue or Nuxt, relative imports only.

import { rankingTierForScore, type RankingTierId } from './rankingTiers'
import { redditScore } from './issuerReputation'

export const RENT_GUARANTEES_VERIFIED_AT = '2026-12-29'

/** Our own listings, measured on that day: the ones whose advert says which guarantee it takes. */
export const GUARANTEE_ADS = Object.freeze({
  total: 24_943,
  /** Say «aseguradoras» without naming any: any insurer is worth trying there. */
  anyInsurerPct: 52.4,
})
export const GUARANTEE_REDDIT = Object.freeze({ threads: 572, comments: 9_998 })

export type GuaranteeKind = 'aseguradora' | 'asociacion' | 'estado'
export type GuaranteeId =
  | 'cgn'
  | 'anda'
  | 'porto'
  | 'sura'
  | 'mapfre'
  | 'sbi'
  | 'sancor'
  | 'bse'
  | 'surco'
  | 'zurich'
  | 'san-cristobal'
  | 'fideciu'
  | 'fga'

export const GUARANTEE_KIND_LABELS: Readonly<Record<GuaranteeKind, string>> = Object.freeze({
  aseguradora: 'Aseguradora',
  asociacion: 'Asociación o fideicomiso',
  estado: 'Del Estado',
})

export interface GuaranteePrice {
  /** `oficial`: its page or simulator. `corredores`: what brokers report. `sin-publicar`: nobody says. */
  basis: 'oficial' | 'corredores' | 'sin-publicar'
  /** What a year costs, in % of ONE month's rent. */
  yearlyPct?: number
  /** The least a year costs, whatever the rent. */
  yearlyMin?: number
  /** A commission every month, in % of the rent. */
  monthlyPct?: number
  /** A fixed amount every month (a membership fee), in pesos. */
  monthlyFixed?: number
  /** What it asks for once, on top of the yearly cost, when the amount cannot be computed. */
  upfront?: string
  note: string
}

/** What it does with the tenant's record in the Clearing. */
export type GuaranteeClearing = 'acepta' | 'caso-a-caso' | 'estudio' | 'no-publica' | 'rechaza'

export interface GuaranteeExit {
  /** A policy that renews by itself every year until the owner signs the termination. */
  renews: boolean
  /** Sends its own inspector or appraiser. */
  inspects: boolean
  /** The tenant can ask for a second look at what they are charged when leaving. */
  secondReview: boolean
  /** Its rules foresee ending the contract early over the state of the home. */
  earlyExit: boolean
  /** Says in writing that it cancels at once with the signed termination. */
  cancelsAtOnce: boolean
  /** Says in writing that damp is between the tenant and the owner. */
  leavesDampToParties: boolean
}

export interface RentGuarantee {
  id: GuaranteeId
  name: string
  kind: GuaranteeKind
  price: GuaranteePrice
  /** Highest rent as a share of income. `null` = it does not publish it. */
  income: {
    share: number | null
    /** Its own share for pensioners, when it publishes another one. */
    pensionerShare?: number
    base: 'liquido' | 'nominal'
    people: number | null
    note: string
  }
  /** Months in the job. `null` = not published or not asked. `professional`: with a degree. */
  seniority: { employee: number | null; independent: number | null; professional?: number }
  /** What it asks an independent worker for besides the income. */
  independentExtra?: string
  clearing: GuaranteeClearing
  /** Only some people can ask for it. */
  onlyFor?: string
  /** Dearest rent it covers, in UR, and the one it reaches in the cases `special` names. */
  maxRentUr?: { usual: number; top: number; special: string }
  /** Take-home income of the home, in UR. */
  homeIncomeUr?: { min: number; max: number }
  payment: { monthly: boolean; instalments: number | null; note: string }
  /** Emergency service at home: `amplia` without a published cap or with a long list. */
  assistance: 'amplia' | 'basica' | null
  cover: { months: number | null; damageRents: number | null; ownerPct: number | null }
  exit: GuaranteeExit
  /** % of the listings that name it. */
  adShare: number
  /** People who judge it, owners left out. */
  reddit: { positive: number; negative: number; mixed: number }
  google: { rating: number; count: number } | null
}

const POLICY: GuaranteeExit = {
  renews: true,
  inspects: false,
  secondReview: false,
  earlyExit: false,
  cancelsAtOnce: false,
  leavesDampToParties: false,
}
const STATE_EXIT: GuaranteeExit = {
  ...POLICY,
  renews: false,
  inspects: true,
  secondReview: true,
  earlyExit: true,
}
const NO_VOTES = { positive: 0, negative: 0, mixed: 0 }

export const RENT_GUARANTEES: readonly RentGuarantee[] = Object.freeze([
  {
    id: 'cgn',
    name: 'Contaduría (CGN)',
    kind: 'estado',
    price: {
      basis: 'oficial',
      monthlyPct: 3,
      note: '3 % del alquiler por mes. No hay cuota de socio ni cobro por el contrato.',
    },
    income: {
      share: 0.5,
      base: 'nominal',
      people: null,
      note: 'Hasta el 50 % del sueldo nominal. Si no alcanza, el dueño puede aceptar la diferencia aparte.',
    },
    seniority: { employee: 6, independent: null },
    clearing: 'acepta',
    onlyFor: 'Funcionarios públicos, jubilados, pensionistas y empleados de empresas inscriptas',
    payment: {
      monthly: true,
      instalments: null,
      note: 'Se descuenta del sueldo junto con el alquiler',
    },
    assistance: null,
    cover: { months: null, damageRents: null, ownerPct: 3 },
    exit: STATE_EXIT,
    adShare: 34,
    reddit: { positive: 54, negative: 17, mixed: 10 },
    google: { rating: 3.6, count: 471 },
  },
  {
    id: 'anda',
    name: 'ANDA',
    kind: 'asociacion',
    price: {
      basis: 'oficial',
      monthlyPct: 3,
      monthlyFixed: 831,
      note: '3 % del alquiler por mes más la cuota de socio: $ 831 (valor de julio de 2026).',
    },
    income: {
      share: 0.4,
      base: 'nominal',
      people: null,
      note: 'Hasta el 40 % del sueldo nominal. Podés sumar ingresos de familiares o amigos.',
    },
    seniority: { employee: 4, independent: 3 },
    independentExtra: 'garante o depósito',
    clearing: 'acepta',
    payment: { monthly: true, instalments: null, note: 'Se descuenta del sueldo o la jubilación' },
    assistance: null,
    cover: { months: null, damageRents: null, ownerPct: 3 },
    exit: { ...POLICY, renews: false, inspects: true },
    adShare: 48.2,
    reddit: { positive: 51, negative: 60, mixed: 20 },
    google: { rating: 3.7, count: 828 },
  },
  {
    id: 'porto',
    name: 'Porto Seguro',
    kind: 'aseguradora',
    price: {
      basis: 'oficial',
      yearlyPct: 72.04,
      yearlyMin: 11_137,
      note: 'Según su simulador. Al contado en redes de cobranza se suman $ 590.',
    },
    income: {
      share: 0.3,
      base: 'liquido',
      people: 5,
      note: 'Hasta el 30 % del ingreso líquido, sumando hasta 5 personas.',
    },
    seniority: { employee: 3, independent: 12, professional: 6 },
    clearing: 'rechaza',
    payment: { monthly: false, instalments: 12, note: 'Hasta 12 cuotas sin recargo con tarjeta' },
    assistance: 'amplia',
    cover: { months: 36, damageRents: 5, ownerPct: 0 },
    exit: POLICY,
    adShare: 33.4,
    reddit: { positive: 25, negative: 32, mixed: 21 },
    google: { rating: 3.9, count: 1374 },
  },
  {
    id: 'sura',
    name: 'SURA',
    kind: 'aseguradora',
    price: {
      basis: 'corredores',
      yearlyPct: 70,
      note: 'No publica el precio. Es lo que informan los corredores.',
    },
    income: {
      share: null,
      base: 'liquido',
      people: null,
      note: 'No publica el tope. En Reddit cuentan que toma el 30 % del líquido.',
    },
    seniority: { employee: null, independent: 12 },
    clearing: 'no-publica',
    payment: { monthly: false, instalments: null, note: 'No publica las cuotas' },
    assistance: 'basica',
    cover: { months: 24, damageRents: 5, ownerPct: 0 },
    exit: { ...POLICY, leavesDampToParties: true },
    adShare: 21.4,
    reddit: { positive: 8, negative: 20, mixed: 3 },
    google: { rating: 3.6, count: 592 },
  },
  {
    id: 'mapfre',
    name: 'Mapfre',
    kind: 'aseguradora',
    price: {
      basis: 'corredores',
      yearlyPct: 72,
      note: 'No publica el precio. Los corredores informan entre 65 y 80 %.',
    },
    income: {
      share: 0.3,
      base: 'liquido',
      people: 5,
      note: 'Hasta el 30 % del ingreso líquido, sumando hasta 5 personas.',
    },
    seniority: { employee: 3, independent: 12 },
    clearing: 'estudio',
    payment: { monthly: false, instalments: null, note: 'No publica las cuotas' },
    assistance: 'amplia',
    cover: { months: 36, damageRents: 6, ownerPct: 0 },
    exit: { ...POLICY, cancelsAtOnce: true },
    adShare: 10,
    reddit: { positive: 11, negative: 6, mixed: 3 },
    google: { rating: 3.1, count: 316 },
  },
  {
    id: 'sbi',
    name: 'SBI Seguros',
    kind: 'aseguradora',
    price: { basis: 'oficial', yearlyPct: 50, note: 'Según el simulador de su página.' },
    income: {
      share: 0.3,
      base: 'liquido',
      people: 5,
      note: 'Hasta el 30 % del ingreso líquido, sumando hasta 5 personas.',
    },
    seniority: { employee: 3, independent: 12 },
    clearing: 'estudio',
    payment: { monthly: false, instalments: 10, note: 'Hasta 10 cuotas sin recargo' },
    assistance: 'basica',
    cover: { months: 24, damageRents: 3, ownerPct: 0 },
    exit: POLICY,
    adShare: 2.6,
    reddit: { positive: 1, negative: 1, mixed: 1 },
    google: { rating: 3.4, count: 75 },
  },
  {
    id: 'sancor',
    name: 'Sancor Seguros',
    kind: 'aseguradora',
    price: { basis: 'oficial', yearlyPct: 65, note: 'Publicado en su página, con IVA incluido.' },
    income: {
      share: 0.3,
      base: 'liquido',
      people: 3,
      note: 'Hasta el 30 % de los ingresos, sumando hasta 3 integrantes de la familia.',
    },
    seniority: { employee: 3, independent: 12 },
    clearing: 'estudio',
    payment: { monthly: false, instalments: 10, note: 'Hasta 10 cuotas sin interés' },
    assistance: 'basica',
    cover: { months: 36, damageRents: 6, ownerPct: 0 },
    exit: POLICY,
    adShare: 1.6,
    reddit: { positive: 3, negative: 1, mixed: 0 },
    google: { rating: 4, count: 420 },
  },
  {
    id: 'bse',
    name: 'BSE',
    kind: 'aseguradora',
    price: {
      basis: 'oficial',
      yearlyPct: 63.75,
      note: 'Precio bonificado de su cotizador. Sin la bonificación es el 75 %.',
    },
    income: {
      share: 1 / 3,
      base: 'liquido',
      people: 4,
      note: 'Tres veces el alquiler en ingresos líquidos, sumando hasta 4 personas.',
    },
    seniority: { employee: null, independent: 12 },
    clearing: 'estudio',
    payment: { monthly: false, instalments: 10, note: 'Hasta 10 cuotas sin recargo con tarjeta' },
    assistance: 'amplia',
    cover: { months: 36, damageRents: null, ownerPct: 0 },
    exit: { ...POLICY, cancelsAtOnce: true },
    adShare: 0.3,
    reddit: { positive: 0, negative: 1, mixed: 0 },
    google: { rating: 4.1, count: 1465 },
  },
  {
    id: 'surco',
    name: 'Surco Seguros',
    kind: 'aseguradora',
    price: {
      basis: 'corredores',
      yearlyPct: 70,
      note: 'No publica el precio. Es lo que informan los corredores.',
    },
    income: {
      share: 0.3,
      base: 'nominal',
      people: 3,
      note: 'Entre el 30 y el 35 % del ingreso nominal, con hasta 2 familiares más.',
    },
    seniority: { employee: 6, independent: 12 },
    clearing: 'estudio',
    payment: { monthly: false, instalments: null, note: 'No publica las cuotas' },
    assistance: 'basica',
    cover: { months: 36, damageRents: null, ownerPct: 0 },
    exit: POLICY,
    adShare: 1,
    reddit: NO_VOTES,
    google: { rating: 4.5, count: 763 },
  },
  {
    id: 'zurich',
    name: 'Zurich Santander',
    kind: 'aseguradora',
    price: {
      basis: 'corredores',
      yearlyPct: 72,
      note: 'No publica el precio. Lo informó una inmobiliaria en 2025.',
    },
    income: {
      share: null,
      base: 'liquido',
      people: 4,
      note: 'No publica el tope. Suma hasta 4 personas.',
    },
    seniority: { employee: 6, independent: 12 },
    clearing: 'estudio',
    payment: { monthly: false, instalments: 12, note: 'Contado o 12 cuotas con tarjeta' },
    assistance: 'basica',
    cover: { months: 24, damageRents: 5, ownerPct: 0 },
    exit: POLICY,
    adShare: 0.5,
    reddit: { positive: 1, negative: 0, mixed: 0 },
    google: { rating: 3.5, count: 142 },
  },
  {
    id: 'san-cristobal',
    name: 'San Cristóbal',
    kind: 'aseguradora',
    price: {
      basis: 'corredores',
      yearlyPct: 70,
      note: 'No publica el precio. Lo informó una inmobiliaria en 2025.',
    },
    income: {
      share: 0.35,
      base: 'liquido',
      people: 3,
      note: 'Hasta el 35 % del ingreso líquido, sumando hasta 3 personas.',
    },
    seniority: { employee: null, independent: null },
    clearing: 'estudio',
    payment: { monthly: false, instalments: 6, note: 'Hasta 6 cuotas con tarjeta' },
    assistance: 'basica',
    cover: { months: 24, damageRents: 5, ownerPct: 0 },
    exit: POLICY,
    adShare: 0,
    reddit: NO_VOTES,
    google: { rating: 4.4, count: 1387 },
  },
  {
    id: 'fideciu',
    name: 'FIDECIU',
    kind: 'asociacion',
    price: { basis: 'sin-publicar', note: 'No publica cuánto cuesta: pedilo por escrito.' },
    income: {
      share: 0.4,
      pensionerShare: 0.3,
      base: 'nominal',
      people: null,
      note: 'Hasta el 40 % del nominal; 30 % si sos jubilado. Podés sumar a tu familia.',
    },
    seniority: { employee: 6, independent: 12 },
    independentExtra: 'un depósito como aval',
    clearing: 'caso-a-caso',
    payment: { monthly: true, instalments: null, note: 'Se descuenta del sueldo o la jubilación' },
    assistance: null,
    cover: { months: null, damageRents: null, ownerPct: null },
    exit: { ...POLICY, renews: false },
    adShare: 5.4,
    reddit: { positive: 1, negative: 0, mixed: 0 },
    google: { rating: 4, count: 60 },
  },
  {
    id: 'fga',
    name: 'Fondo de Garantía (FGA)',
    kind: 'estado',
    price: {
      basis: 'oficial',
      monthlyPct: 3,
      upfront: 'Más un depósito al empezar',
      note: '3 % del alquiler por mes, más un depósito por única vez: el 24 % de la garantía, o el 12 % si tenés entre 18 y 29 años.',
    },
    income: {
      share: null,
      base: 'liquido',
      people: null,
      note: 'El hogar tiene que ganar entre 15 y 100 UR líquidas. El monto lo fija la entrevista.',
    },
    seniority: { employee: 3, independent: 3 },
    clearing: 'caso-a-caso',
    onlyFor: 'Quien no puede pedir la de Contaduría y busca un alquiler bajo',
    maxRentUr: {
      usual: 18,
      top: 22.5,
      special: 'una vivienda promovida (21 UR) o jóvenes de hasta 29 años (22,5 UR)',
    },
    homeIncomeUr: { min: 15, max: 100 },
    payment: { monthly: true, instalments: null, note: 'Se paga con el alquiler, en Abitab' },
    assistance: null,
    cover: { months: null, damageRents: null, ownerPct: 3 },
    exit: STATE_EXIT,
    adShare: 0.2,
    reddit: NO_VOTES,
    google: null,
  },
])

export function guaranteeById(id: string): RentGuarantee | undefined {
  return RENT_GUARANTEES.find(item => item.id === id)
}

// ── What it costs and what it asks, for a given rent ─────────────────────────

/** The rent of the examples and of the board before the reader types one. */
export const DEFAULT_RENT = 25_000

/** What a year costs the tenant, in pesos. `null` when nobody publishes it. */
export function yearlyCost({ price }: RentGuarantee, rent: number): number | null {
  if (!(rent > 0)) return null
  if (price.yearlyPct !== undefined)
    return Math.max(price.yearlyMin ?? 0, Math.round((rent * price.yearlyPct) / 100))
  if (price.monthlyPct === undefined) return null
  return Math.round(12 * ((rent * price.monthlyPct) / 100 + (price.monthlyFixed ?? 0)))
}

/** The income it asks for that rent, before («nominal») or after («líquido») the deductions. */
export function incomeNeeded(
  { income }: RentGuarantee,
  rent: number,
  pensioner = false
): number | null {
  const share = pensioner ? (income.pensionerShare ?? income.share) : income.share
  return share === null || !(rent > 0) ? null : Math.ceil(rent / share - 1e-6)
}

/** What to write where there is no share to compute: the home's bounds, or that it says nothing. */
export const incomeWithoutShare = ({ homeIncomeUr }: RentGuarantee): string =>
  homeIncomeUr ? `De ${homeIncomeUr.min} a ${homeIncomeUr.max} UR` : 'No lo publica'

/**
 * What part of the pay before deductions reaches the pocket. `most` never makes anyone look richer
 * than they are: an employee leaves at least 18 % in BPS and FONASA, and a pensioner or an
 * independent may leave almost nothing. `least` is a high pay with its IRPF. Between `most` and `least` only the payslip can tell.
 */
const NET_OF_NOMINAL = {
  empleado: { most: 0.82, least: 0.6 },
  otro: { most: 1, least: 0.9 },
} as const

// ── Would they give it to me? ────────────────────────────────────────────────

export type Situation = 'privado' | 'publico' | 'jubilado' | 'independiente'
export const SITUATIONS: readonly { value: Situation; title: string }[] = Object.freeze([
  { value: 'privado', title: 'Empleado privado' },
  { value: 'publico', title: 'Funcionario público' },
  { value: 'jubilado', title: 'Jubilado o pensionista' },
  { value: 'independiente', title: 'Independiente o unipersonal' },
])

export interface TenantProfile {
  rent: number
  /** Take-home pay of everyone who signs. `null` = not said. */
  income: number | null
  situation: Situation
  /** Months in the job or in the activity. `null` = not said. */
  months: number | null
  inClearing: boolean
}

export interface GuaranteeFit {
  /**
   * `no`: something it publishes leaves you out. `consultar`: it depends on them. `sin-dato`: nothing
   * shuts the door, and without the pay there is no answer.
   */
  status: 'si' | 'no' | 'consultar' | 'sin-dato'
  reason: string
}

const pesos = (value: number) => `$ ${Math.round(value).toLocaleString('es-UY')}`

/** Whether what the provider publishes lets this person in. Always one reason, the one that decides. */
export function guaranteeFit(
  item: RentGuarantee,
  { rent, income, situation, months, inClearing }: TenantProfile,
  urValue: number | null = null
): GuaranteeFit {
  const no = (reason: string): GuaranteeFit => ({ status: 'no', reason })
  const ask = (reason: string): GuaranteeFit => ({ status: 'consultar', reason })
  const stateWorker = situation === 'publico' || situation === 'jubilado'

  if (item.id === 'cgn' && situation === 'independiente') return no('No es para independientes')
  if (item.id === 'fga') {
    if (stateWorker) return no('Te corresponde la de Contaduría')
  }
  const { maxRentUr, homeIncomeUr } = item
  if (urValue && maxRentUr && rent > maxRentUr.top * urValue)
    return no(`Cubre alquileres de hasta ${maxRentUr.usual} UR`)
  if (urValue && homeIncomeUr && income !== null) {
    if (income > homeIncomeUr.max * urValue)
      return no(`Es para hogares que ganan hasta ${homeIncomeUr.max} UR`)
    // Young people (18 to 29) have a programme of their own, without that minimum.
    if (income < homeIncomeUr.min * urValue)
      return ask(`Con menos de ${homeIncomeUr.min} UR, sólo si tenés entre 18 y 29 años`)
  }
  if (inClearing && item.clearing === 'rechaza') return no('No acepta a nadie en el clearing')

  const minimum =
    situation === 'jubilado'
      ? null
      : situation === 'independiente'
        ? item.seniority.independent
        : item.id === 'anda' && situation === 'publico'
          ? 1
          : item.seniority.employee
  const { professional } = item.seniority
  const shortTime = months !== null && minimum !== null && months < minimum
  const onlyProfessional =
    shortTime &&
    situation === 'independiente' &&
    professional !== undefined &&
    months >= professional
  if (shortTime && !onlyProfessional) return no(`Pide ${minimum} meses de antigüedad`)

  const needed = incomeNeeded(item, rent, situation === 'jubilado')
  if (income !== null && needed !== null) {
    const nominal = item.income.base === 'nominal'
    const net =
      NET_OF_NOMINAL[situation === 'privado' || situation === 'publico' ? 'empleado' : 'otro']
    const missing = needed - (nominal ? income / net.most : income)
    if (missing > 0)
      return nominal && income / net.least >= needed
        ? ask(`Estás cerca: tu recibo tiene que decir ${pesos(needed)} de nominal`)
        : no(`Te faltan ${pesos(missing)} de sueldo ${nominal ? 'nominal' : 'líquido'}`)
  }

  if (item.id === 'cgn' && situation === 'privado')
    return ask('Sólo si tu empresa está inscripta: preguntá en recursos humanos')
  if (urValue && maxRentUr && rent > maxRentUr.usual * urValue)
    return ask(`Pasa de ${maxRentUr.usual} UR: sólo para ${maxRentUr.special}`)
  if (item.id === 'fga') return ask('Lo define una entrevista en el Ministerio de Vivienda')
  if (inClearing && item.clearing === 'estudio')
    return ask('Hace un estudio de crédito y no dice que acepte clearing')
  if (inClearing && item.clearing === 'no-publica')
    return ask('No publica qué hace con el clearing: preguntá antes')
  if (inClearing) return ask('Acepta gente en el clearing, con su aprobación')
  if (onlyProfessional)
    return ask(`Con ${professional} meses, sólo si sos profesional: si no, pide ${minimum}`)
  if (situation === 'independiente' && item.independentExtra)
    return ask(`Pide además ${item.independentExtra}`)
  if (income === null)
    return { status: 'sin-dato', reason: 'Poné tu sueldo para saber si te alcanza' }
  if (needed === null) return ask('No publica cuánto sueldo pide')
  return { status: 'si', reason: 'Tu sueldo alcanza' }
}

// ── The score ────────────────────────────────────────────────────────────────

export type GuaranteeDim =
  'precio' | 'aceptacion' | 'acceso' | 'salida' | 'opiniones' | 'servicio' | 'dueno'

export interface GuaranteeRubricRow {
  id: GuaranteeDim
  label: string
  what: string
}

export const GUARANTEE_RUBRIC: readonly GuaranteeRubricRow[] = Object.freeze([
  {
    id: 'precio',
    label: 'Precio',
    what: 'Lo que pagás en un año para tu alquiler. Pierde puntos la que no lo publica o pide un depósito.',
  },
  {
    id: 'aceptacion',
    label: 'Cuántos avisos la aceptan',
    what: 'Los avisos que la nombran. A las aseguradoras les suma parte de los que dicen «aseguradoras» sin nombrar ninguna.',
  },
  {
    id: 'acceso',
    label: 'Qué te piden',
    what: 'Sueldo, antigüedad, cuántas personas suman ingresos y qué hacen con el clearing.',
  },
  {
    id: 'salida',
    label: 'Si algo sale mal',
    what: 'Si inspecciona, si podés discutir lo que te cobran al irte y si la póliza se renueva sola.',
  },
  {
    id: 'opiniones',
    label: 'Qué dice la gente',
    what: 'Opiniones en Reddit, sin contar a los dueños, y las estrellas de su oficina en Google.',
  },
  {
    id: 'servicio',
    label: 'Asistencia y cuotas',
    what: 'Cerrajero, sanitario y electricista incluidos, y en cuántas cuotas se paga.',
  },
])

const clamp = (value: number) => Math.round(Math.min(100, Math.max(0, value)))

const SCORERS: Readonly<Record<GuaranteeDim, (item: RentGuarantee, rent: number) => number>> = {
  // 36 % of a month's rent (the State's 3 % a month) is 100 points and a whole month, 20.
  precio(item, rent) {
    const cost = yearlyCost(item, rent)
    if (cost === null) return 40
    const share = (cost / rent) * 100
    return (
      100 -
      (share - 36) * 1.25 -
      (item.price.basis === 'oficial' ? 0 : 6) -
      (item.price.upfront ? 15 : 0)
    )
  },
  aceptacion: item =>
    30 + item.adShare + (item.kind === 'aseguradora' ? GUARANTEE_ADS.anyInsurerPct * 0.6 : 0),
  acceso(item) {
    const { share, base, people } = item.income
    const net =
      share === null ? 0.3 : base === 'nominal' ? share / NET_OF_NOMINAL.empleado.most : share
    const months = item.seniority.employee
    return (
      50 +
      (net * 100 - 30) * 1.2 +
      (share === null ? 0 : (people ?? 5) >= 5 ? 8 : people === 4 ? 6 : 4) +
      (months === null ? 0 : months <= 3 ? 6 : months <= 4 ? 4 : 0) +
      { acepta: 12, 'caso-a-caso': 8, estudio: 0, 'no-publica': 0, rechaza: -6 }[item.clearing] -
      (item.onlyFor ? 20 : 0)
    )
  },
  salida: ({ exit }) =>
    50 -
    (exit.renews ? 10 : 0) +
    (exit.inspects ? 20 : 0) +
    (exit.secondReview ? 10 : 0) +
    (exit.earlyExit ? 15 : 0) +
    (exit.cancelsAtOnce ? 10 : 0) -
    (exit.leavesDampToParties ? 8 : 0),
  opiniones({ reddit, google }) {
    const opinions = reddit.positive + reddit.negative + reddit.mixed
    const net = opinions ? ((reddit.positive - reddit.negative) / opinions) * 100 : 0
    const people = redditScore({ net, opinions })
    return google ? people * 0.6 + ((google.rating - 1) / 4) * 100 * 0.4 : people
  },
  servicio: ({ assistance, payment }) =>
    40 +
    (assistance === 'amplia' ? 40 : assistance === 'basica' ? 30 : 0) +
    (payment.monthly ? 20 : (payment.instalments ?? 0) >= 10 ? 15 : payment.instalments ? 8 : 0),
  // What the owner looks at: how long they are paid, how much damage it covers and what it takes.
  dueno: ({ cover, exit }) =>
    20 +
    // ANDA and the State go on paying until the home is handed back: as good as the longest policy.
    (cover.months === null ? (exit.inspects ? 35 : 20) : cover.months >= 36 ? 35 : 22) +
    (cover.damageRents === null ? 8 : cover.damageRents * 4) +
    (cover.ownerPct === null ? 8 : cover.ownerPct === 0 ? 21 : 0),
}

export type GuaranteeWeights = Partial<Record<GuaranteeDim, number>>

export interface GuaranteePriority {
  id: string
  label: string
  icon: string
  weights: GuaranteeWeights
}

export const GUARANTEE_PRIORITIES: readonly GuaranteePriority[] = Object.freeze([
  {
    id: 'todo',
    label: 'Un poco de todo',
    icon: 'mdi-scale-balance',
    weights: { precio: 26, aceptacion: 22, acceso: 18, salida: 16, opiniones: 10, servicio: 8 },
  },
  {
    id: 'precio',
    label: 'Que salga barata',
    icon: 'mdi-cash',
    weights: { precio: 70, aceptacion: 10, acceso: 10, servicio: 10 },
  },
  {
    id: 'aceptacion',
    label: 'Que me la acepten',
    icon: 'mdi-home-search-outline',
    weights: { aceptacion: 75, precio: 15, acceso: 10 },
  },
  {
    id: 'acceso',
    label: 'Que pida menos sueldo',
    icon: 'mdi-account-cash-outline',
    weights: { acceso: 75, precio: 15, aceptacion: 10 },
  },
  {
    id: 'salida',
    label: 'Que me respalde',
    icon: 'mdi-shield-check-outline',
    weights: { salida: 65, opiniones: 25, servicio: 10 },
  },
  {
    id: 'dueno',
    label: 'Soy el dueño',
    icon: 'mdi-key-variant',
    weights: { dueno: 100 },
  },
])
export const DEFAULT_WEIGHTS = GUARANTEE_PRIORITIES[0]!.weights

export function guaranteeScores(
  item: RentGuarantee,
  rent = DEFAULT_RENT
): Record<GuaranteeDim, number> {
  return Object.fromEntries(
    Object.entries(SCORERS).map(([dim, score]) => [dim, clamp(score(item, rent))])
  ) as Record<GuaranteeDim, number>
}

export interface RankedGuarantee extends RentGuarantee {
  score: number
  tier: RankingTierId
  rank: number
  scores: Record<GuaranteeDim, number>
}

/** Every guarantee, best first, for a rent and for what the reader cares about. */
export function rankGuarantees(
  rent = DEFAULT_RENT,
  weights: GuaranteeWeights = DEFAULT_WEIGHTS,
  pool: readonly RentGuarantee[] = RENT_GUARANTEES
): RankedGuarantee[] {
  const entries = Object.entries(weights) as [GuaranteeDim, number][]
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0)
  return pool
    .map(item => {
      const scores = guaranteeScores(item, rent > 0 ? rent : DEFAULT_RENT)
      const score = Math.round(
        entries.reduce((sum, [dim, weight]) => sum + scores[dim] * weight, 0) / total
      )
      return { ...item, scores, score, tier: rankingTierForScore(score), rank: 0 }
    })
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'es'))
    .map((item, index) => ({ ...item, rank: index + 1 }))
}
