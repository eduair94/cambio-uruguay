// Cuánto vende, cuesta y deja abrir un local: la cuenta de /donde-abrir-un-negocio-uruguay para un rubro en una zona.
//
// Pura y sin red: la hace el servidor para todas las combinaciones y la vuelve a hacer el navegador cuando el lector cambia
// un número. De dónde sale cada número: negocioEconomia.ts (el rubro), negocioCostos.ts (lo común a todos) y el job
// `currency-negocios-nichos` (alquiler, compra, ingreso y competencia de la zona). Por qué así: docs/app/NICHOS_DE_NEGOCIOS.md.
import { NEGOCIO_COSTOS as C } from './negocioCostos'
import type { NicheCell, NichePrices, NicheZone } from './negocioNichos'

/** De cada diez locales, uno está por debajo de `low` y uno por encima de `high`. */
export interface Range {
  low: number
  mid: number
  high: number
}
export interface RubroEconomia {
  rubro: string
  /** El local que se modela, en una frase. */
  format: string
  m2: Range
  /** Por mes y con IVA, un local ya instalado en un barrio típico. */
  sales: Range
  /** De qué se compone esa venta: cuántos por mes y a cuánto. */
  drivers: { what: string; ticketUyu: number; units: number }[]
  /** Meses hasta vender lo normal. */
  rampMonths: number
  /** IVA de lo que vende y de lo que compra. */
  vatRate: number
  goodsVatRate: number
  /** Si puede pagar la cuota fija de Literal E mientras venda poco. Los profesionales universitarios no. */
  literalE: boolean
  /** Mercadería e insumos, en % de las ventas sin IVA. */
  goodsPct: Range
  /** Sin contar al dueño, en personas de jornada completa. */
  staff: { role: string; count: Range; nominalUyu: number }[]
  /** Lo que se vende por aplicaciones y lo que se lleva cada pedido, en %. */
  delivery?: { sharePct: number; commissionPct: number }
  /** `payUyu`: lo que ganaría como empleado haciendo lo mismo. `feeUyu`: lo que aporta si no va por el BPS común. */
  owner: { role: string; payUyu: number; feeUyu: number | null }
  /** El profesional que exige la ley. `usual`: lo común es que lo sea el dueño. */
  professional: {
    title: string
    monthlyUyu: number
    /** Si el dueño no lo es, no tiene qué hacer ahí: el profesional hace su trabajo. */
    replacesOwner: boolean
    usual: boolean
  } | null
  energyKwh: Range
  other: { what: string; monthlyUyu: number }[]
  equipment: { what: string; qty: number; usd: number }[]
  equipmentUsd: Range
  fitOutUsdM2: Range
  /** Si el local ya fue del mismo rubro: la obra por m² y lo que falta comprar. */
  equipped?: { fitOutUsdM2: number; equipmentUsd: number }
  stockUsd: Range
  permitsUsd: Range
  permits: { what: string; who: string; url: string }[]
  /** Cuánto más se gasta en el rubro por cada 1 % más de ingreso, en %. */
  elasticity: number
  /** De 100 que abren, cuántos cerraron antes de cumplir tres años, si no es lo de cualquier comercio. */
  closedByYear3?: number
  premises: string
  sources: { label: string; url: string }[]
  /** Lo más flojo de la ficha. */
  caveat: string
}

/** Lo que el lector puede cambiar. */
export interface CaseSetup {
  m2: number
  /** Por mes, con IVA. */
  salesUyu: number
  rentUyu: number
  /** Personas de jornada completa además del dueño. */
  staff: number
  goodsPct: number
  /** Equipos, obra, mercadería y trámites, sin lo que se paga al firmar ni los meses de arranque. */
  investmentUsd: number
  /** El dueño es el profesional que exige la ley. Donde no se exige ninguno, da igual. */
  ownerIsProfessional: boolean
  /** El local ya fue del mismo rubro y tiene la obra hecha. */
  equipped?: boolean
}

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value))
const sum = <T>(items: readonly T[], of: (item: T) => number): number =>
  items.reduce((total, item) => total + of(item), 0)

/**
 * Cuánto cambia lo que vende cada negocio cuando hay más o menos que en las zonas parecidas. Medido el 30/12/2026 con las
 * opiniones de Google de 9.000 negocios de diez rubros en 140 zonas: con el doble de negocios que los esperados, cada uno
 * junta entre 10 % (promedio) y 26 % menos (mediana). O sea que casi todo lo que sobra o falta ya lo explica la demanda.
 */
export const CROWDING = 0.3
const VOLUME = [0.7, 1.5] as const
/** El ingreso de una zona es una estimación: en las puntas no se le cree del todo. */
const INCOME_EFFECT = [0.7, 1.6] as const

/** Cuánto vendería uno nuevo contra uno típico, por la competencia: 1,2 es un quinto más. */
export const volumeOf = ({ count, expected }: Pick<NicheCell, 'count' | 'expected'>): number =>
  clamp((Math.max(expected, 1) / (count + 1)) ** CROWDING, ...VOLUME)
export const incomeEffect = (income: number, elasticity: number): number =>
  clamp((income / 100) ** elasticity, ...INCOME_EFFECT)

/** De la mitad al que está peor (o mejor) que nueve de cada diez, en una campana. */
const TENTH = 1.2816
/** Cuánto varían las ventas entre locales del mismo rubro, en logaritmo. */
export const salesSpread = ({ sales }: Pick<RubroEconomia, 'sales'>): number =>
  Math.log(sales.high / sales.low) / (2 * TENTH)
/**
 * Lo que vendería contra el local típico, juntando lo que se sabe del lugar. Lo que no se sabe (quién atiende, qué tan bueno
 * es) pesa más: en el mejor lugar, lo esperable no pasa de lo que venden 84 de cada 100. Se frena de a poco, así un lugar
 * mejor sigue dando más que uno bueno.
 */
export function salesShare(economia: Pick<RubroEconomia, 'sales'>, ...effects: number[]): number {
  const spread = salesSpread(economia)
  return Math.exp(spread * Math.tanh(sum(effects, effect => Math.log(effect)) / spread))
}

/** Lo que piden por un local de ese tamaño en la zona. */
export function shopPrice(
  perM2: number,
  { curve }: Pick<NichePrices, 'curve'>,
  m2: number
): number {
  const size = Math.log(clamp(m2, 12, 600) / 50)
  return perM2 * Math.exp(curve[0] * size + curve[1] * size * size) * m2
}

export interface CaseContext {
  economia: RubroEconomia
  zone: Pick<NicheZone, 'rent' | 'sale' | 'income'>
  cell: Pick<NicheCell, 'count' | 'expected'>
  prices: { rent: NichePrices; sale: NichePrices | null }
  usdUyu: number
}

/** Las partes de lo que cuesta dejar el local listo para abrir, en dólares. `share`: lo que vende contra el típico. */
export function setupParts(economia: RubroEconomia, m2: number, share: number, equipped = false) {
  const ready = equipped ? economia.equipped : undefined
  return {
    equipment: ready?.equipmentUsd ?? economia.equipmentUsd.mid,
    fitOut: (ready?.fitOutUsdM2 ?? economia.fitOutUsdM2.mid) * m2,
    stock: economia.stockUsd.mid * share,
    permits: economia.permitsUsd.mid,
  }
}
/** La gente que hace falta para vender `share` veces lo del local típico. */
const staffOf = (economia: RubroEconomia, share: number): number =>
  sum(economia.staff, ({ count }) => clamp(count.mid * share, count.low, count.high))

const near = (value: number, step: number): number =>
  Number((Math.round(value / step) * step).toFixed(2))

/**
 * El caso como lo estima la página, con lo que el lector ya cambió: si dijo otro tamaño, el alquiler y la obra son los de ese
 * tamaño. Quien abre elige el local según lo que espera vender: con la mitad de ventas, uno 30 % más chico y la mitad de la
 * gente.
 */
export function setupOf(
  { economia, zone, cell, prices }: CaseContext,
  changed: Partial<CaseSetup> = {}
): CaseSetup {
  const usual = salesShare(economia, volumeOf(cell), incomeEffect(zone.income, economia.elasticity))
  const { low, mid, high } = economia.m2
  const m2 = changed.m2 ?? Math.round(clamp(mid * Math.sqrt(usual), low, high))
  const salesUyu = changed.salesUyu ?? near(economia.sales.mid * usual, 1000)
  const share = salesUyu / economia.sales.mid
  return {
    m2,
    salesUyu,
    rentUyu: near(shopPrice(zone.rent.perM2, prices.rent, m2), 500),
    staff: near(staffOf(economia, share), 0.1),
    goodsPct: economia.goodsPct.mid,
    investmentUsd: near(
      sum(Object.values(setupParts(economia, m2, share, changed.equipped)), part => part),
      100
    ),
    ownerIsProfessional: economia.professional?.usual ?? true,
    ...changed,
  }
}

/** Lo que cuesta por mes una persona: sueldo, aportes, aguinaldo, salario vacacional y seguro. */
export const employeeCost = (nominalUyu: number): number => nominalUyu * C.employeeFactor
/** El sueldo promedio de quienes trabajan ahí. Si no hay nadie más, el del primer puesto que se cubriría. */
function averagePay({ staff, owner }: RubroEconomia): number {
  const people = sum(staff, ({ count }) => count.mid)
  if (people) return sum(staff, ({ count, nominalUyu }) => count.mid * nominalUyu) / people
  return staff[0]?.nominalUyu ?? owner.payUyu
}

export type CostKey =
  | 'goods'
  | 'staff'
  | 'rent'
  | 'delivery'
  | 'professional'
  | 'energy'
  | 'cards'
  | 'other'
  | 'ownerBps'
  | 'taxes'
export interface MonthResult {
  salesUyu: number
  /** Lo que se vende sin el IVA que se le pasa a la DGI. En Literal E, todo. */
  netUyu: number
  regime: 'literalE' | 'general'
  costs: Record<CostKey, number>
  /** Lo que queda para el dueño, que trabaja ahí. */
  takesUyu: number
  /** Lo que cobraría en la mano como empleado haciendo lo mismo. Cero si el trabajo lo hace un profesional contratado. */
  ownerPayUyu: number
  /** Lo que queda después de pagarle eso: lo que da el negocio y no el trabajo. */
  profitUyu: number
}

/** Lo que se paga de IRAE por mes: sobre lo que se gana o lo que la DGI presume, lo que dé menos, con un mínimo. */
function irae(netUyu: number, incomeUyu: number, ownerBaseUyu: number): number {
  const annual = netUyu * 12
  let presumed = 0
  let floor = 0
  for (const { upToUi, share } of C.irae.presumed) {
    const top = upToUi * C.uiUyu
    presumed += (Math.min(annual, top) - floor) * share
    if (annual <= top) break
    floor = top
  }
  const taxable = Math.max(0, Math.min(incomeUyu, presumed / 12) - ownerBaseUyu)
  const least = C.irae.minimum.find(({ times }) => annual <= times * C.literalE.capUyu)!.uyu
  return Math.max(C.irae.rate * taxable, least)
}

export function monthOf(economia: RubroEconomia, setup: CaseSetup): MonthResult {
  const { salesUyu, staff } = setup
  const { professional, owner } = economia
  const hired = professional !== null && !setup.ownerIsProfessional
  const ownerPayUyu = hired && professional.replacesOwner ? 0 : owner.payUyu * C.employeeTakeHome
  const withVat = 1 + C.vatRate / 100
  const net = salesUyu / (1 + economia.vatRate / 100)
  const goods = (net * setup.goodsPct) / 100
  const { ownerBps } = C
  const topPay = Math.max(0, ...economia.staff.map(({ nominalUyu }) => nominalUyu))
  const ownerBase = staff ? Math.max(ownerBps.minimumBaseUyu, topPay) : ownerBps.aloneBaseUyu
  // Lo que cuesta igual en los dos regímenes.
  const same = {
    staff: employeeCost(averagePay(economia)) * staff,
    rent: setup.rentUyu * (1 + C.rentExtraPct / 100),
    professional: hired ? professional.monthlyUyu : 0,
    other: sum(economia.other, ({ monthlyUyu }) => monthlyUyu) + C.accountantUyu,
    ownerBps:
      (!hired && owner.feeUyu) ||
      (staff
        ? ownerBps.withStaffUyu + ownerBps.rate * (ownerBase - ownerBps.minimumBaseUyu)
        : ownerBps.aloneUyu),
  }
  const running = sum(Object.values(same), value => value)
  // En el régimen general el IVA de lo que se compra se descuenta. En Literal E no, pero tampoco se paga el de lo vendido.
  const energy = C.energy.fixedUyu + C.energy.kwhUyu * economia.energyKwh.mid
  const cards = (salesUyu * C.cardsPct) / 100
  // La comisión se cobra sobre el pedido con IVA, y la aplicación le suma el suyo.
  const { sharePct = 0, commissionPct = 0 } = economia.delivery ?? {}
  const delivery = (salesUyu * sharePct * commissionPct) / 1e4
  const income = net - goods - running - delivery - (energy + cards) / withVat
  const taxes = irae(net, income, ownerBase)
  const general = income - taxes

  const { capUyu, quotaUyu, maxPct } = C.literalE
  const quota = Math.min(quotaUyu, (salesUyu * maxPct) / 100)
  const goodsWithVat = goods * (1 + economia.goodsVatRate / 100)
  const simple = salesUyu - goodsWithVat - running - energy - cards - delivery * withVat - quota
  const literalE = economia.literalE && salesUyu * 12 <= capUyu && simple >= general

  const takesUyu = literalE ? simple : general
  return {
    salesUyu,
    netUyu: literalE ? salesUyu : net,
    regime: literalE ? 'literalE' : 'general',
    costs: literalE
      ? { goods: goodsWithVat, ...same, delivery: delivery * withVat, energy, cards, taxes: quota }
      : { goods, ...same, delivery, energy: energy / withVat, cards: cards / withVat, taxes },
    takesUyu,
    ownerPayUyu,
    profitUyu: takesUyu - ownerPayUyu,
  }
}

export interface CaseResult {
  month: MonthResult
  /** Ocho de cada diez locales así quedarían entre estos dos, por mes. */
  profitRange: { low: number; high: number }
  /** De cien locales así, cuántos cubrirían los costos y el sueldo del dueño. */
  chance: number
  entry: { setupUsd: number; signingUsd: number; rampUsd: number; totalUsd: number }
  /** Meses hasta recuperar lo invertido, desde que vende lo normal. null si no deja nada después del sueldo del dueño. */
  paybackMonths: number | null
  /** Ganancia de un año sobre lo invertido, en %. */
  roiPct: number
  /** Cuánto mueve la ganancia del mes cada cosa, de la que más a la que menos. */
  drivers: { key: 'sales' | 'rent' | 'goods'; low: number; high: number }[]
}
export interface CaseLimits {
  /** Lo que hay que vender por mes para cubrir los costos y el sueldo del dueño. null si no alcanza con nada. */
  breakEvenUyu: number | null
  /** El alquiler más caro con el que todavía los cubre. Cero si no los cubre ni gratis. */
  maxRentUyu: number
}
export interface BuyResult {
  priceUsd: number
  closingUsd: number
  /** Los primeros meses, sin alquiler. */
  rampUsd: number
  /** El local, la escritura, dejarlo listo y los primeros meses. */
  totalUsd: number
  /** Impuestos, seguro y arreglos del edificio, por año. */
  yearlyUsd: number
  /** Lo que se ahorra de alquiler, menos esos gastos, sobre lo que cuesta comprar. En % por año. */
  yieldPct: number
  /** El negocio y el local juntos: lo que dejan en un año sobre todo lo puesto, en %. */
  roiPct: number
  /** Meses hasta recuperar todo lo puesto. null si no deja nada después del sueldo del dueño. */
  paybackMonths: number | null
  /** El mes de quien es dueño del local: en lugar del alquiler van los gastos del edificio. */
  setup: CaseSetup
  month: MonthResult
}

/** Los primeros meses se vende menos: arranca en un tercio y sube parejo. */
const FIRST_MONTH = 0.35
/** Lo que hay que poner del bolsillo hasta que el local se paga solo. El dueño todavía no cobra. */
function rampLoss(economia: RubroEconomia, setup: CaseSetup): number {
  const months = Array.from({ length: economia.rampMonths }, (_, month) => month)
  return sum(months, month => {
    const share = FIRST_MONTH + ((1 - FIRST_MONTH) * month) / economia.rampMonths
    const { takesUyu } = monthOf(economia, { ...setup, salesUyu: setup.salesUyu * share })
    return Math.max(0, -takesUyu)
  })
}

/** La parte de una campana que queda a la izquierda de `z`. */
function below(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const tail =
    0.3989423 *
    Math.exp((-z * z) / 2) *
    t *
    (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))))
  return z > 0 ? 1 - tail : tail
}

/** Nadie vende más que esto en un local así: si no alcanza, el margen no da. */
const MOST_SALES = 2e7

function breakEven(economia: RubroEconomia, setup: CaseSetup): number | null {
  const covers = (salesUyu: number) => monthOf(economia, { ...setup, salesUyu }).profitUyu >= 0
  // Al pasar el tope de Literal E se empieza a pagar IVA y la ganancia baja: se busca primero de un lado y después del otro.
  const cap = C.literalE.capUyu / 12
  let low = 0
  let high = cap
  // Quien ya vende más que el tope y pierde no va a cerrar vendiendo menos.
  if (!covers(cap) || (setup.salesUyu > cap && !covers(setup.salesUyu))) {
    low = cap
    do {
      if (high > MOST_SALES) return null
      high *= 2
    } while (!covers(high))
  }
  for (let step = 0; step < 25; step++) {
    const middle = (low + high) / 2
    if (covers(middle)) high = middle
    else low = middle
  }
  return high
}

function maxRent(economia: RubroEconomia, setup: CaseSetup): number {
  const covers = (rentUyu: number) => monthOf(economia, { ...setup, rentUyu }).profitUyu >= 0
  if (!covers(0)) return 0
  let low = 0
  let high = setup.salesUyu
  for (let step = 0; step < 20; step++) {
    const middle = (low + high) / 2
    if (covers(middle)) low = middle
    else high = middle
  }
  return low
}

/** `rentIsKnown`: el alquiler es el de un local que el lector ya vio, no lo que se estima de la zona. */
export function evaluateCase(
  context: CaseContext,
  setup = setupOf(context),
  rentIsKnown = false
): CaseResult {
  const { economia, prices, usdUyu } = context
  const month = monthOf(economia, setup)
  const change = (part: Partial<CaseSetup>): number =>
    monthOf(economia, { ...setup, ...part }).profitUyu - month.profitUyu
  /** Con más o menos clientes también cambia la gente que hace falta. */
  const selling = (ratio: number): number => {
    const share = setup.salesUyu / economia.sales.mid
    const usual = staffOf(economia, share)
    const needed = usual ? staffOf(economia, share * ratio) / usual : 1
    return change({ salesUyu: setup.salesUyu * ratio, staff: setup.staff * needed })
  }
  const { sales, goodsPct } = economia
  const { error } = prices.rent
  const every: CaseResult['drivers'] = [
    { key: 'sales', low: selling(sales.low / sales.mid), high: selling(sales.high / sales.mid) },
    {
      key: 'rent',
      low: change({ rentUyu: setup.rentUyu * error.high }),
      high: change({ rentUyu: setup.rentUyu * error.low }),
    },
    {
      key: 'goods',
      low: change({ goodsPct: (setup.goodsPct * goodsPct.high) / goodsPct.mid }),
      high: change({ goodsPct: (setup.goodsPct * goodsPct.low) / goodsPct.mid }),
    },
  ]
  const drivers = every.filter(({ key }) => key !== 'rent' || !rentIsKnown)
  drivers.sort((a, b) => b.high - b.low - (a.high - a.low))
  const { profitUyu } = month
  const down = Math.hypot(...drivers.map(({ low }) => low))
  const up = Math.hypot(...drivers.map(({ high }) => high))
  const spread = (profitUyu >= 0 ? down : up) / TENTH

  const signingUsd = (setup.rentUyu * C.entryRents) / usdUyu
  const rampUsd = rampLoss(economia, setup) / usdUyu
  const totalUsd = setup.investmentUsd + signingUsd + rampUsd
  const yearUsd = (profitUyu * 12) / usdUyu

  return {
    month,
    profitRange: { low: profitUyu - down, high: profitUyu + up },
    chance: Math.round(100 * below(spread ? profitUyu / spread : 0)),
    entry: { setupUsd: setup.investmentUsd, signingUsd, rampUsd, totalUsd },
    paybackMonths: profitUyu > 0 ? totalUsd / (profitUyu / usdUyu) : null,
    roiPct: (100 * yearUsd) / totalUsd,
    drivers,
  }
}

export const limitsOf = (economia: RubroEconomia, setup: CaseSetup): CaseLimits => ({
  breakEvenUyu: breakEven(economia, setup),
  maxRentUyu: maxRent(economia, setup),
})

/** Comprar el local en vez de alquilarlo. `askedUsd`: lo que piden por uno publicado. null si no se sabe el precio. */
export function buyCase(
  { zone, prices, economia, usdUyu }: CaseContext,
  setup: CaseSetup,
  { month, entry }: CaseResult,
  askedUsd?: number
): BuyResult | null {
  const priceUsd =
    askedUsd ??
    (zone.sale && prices.sale ? shopPrice(zone.sale.perM2, prices.sale, setup.m2) : null)
  if (priceUsd === null) return null
  const closingUsd = (priceUsd * C.purchasePct) / 100
  const yearlyUsd = (priceUsd * C.ownershipPct) / 100
  // Sin alquiler se gana más y se paga más impuesto: se hace el mes de nuevo en vez de sumarle el alquiler.
  const rentUyu = (yearlyUsd * usdUyu) / 12 / (1 + C.rentExtraPct / 100)
  const owned = { ...setup, rentUyu }
  const own = monthOf(economia, owned)
  const savedUsd = ((own.takesUyu - month.takesUyu) * 12) / usdUyu
  const profitUsd = (own.profitUyu * 12) / usdUyu
  const ownUsd = priceUsd + closingUsd
  const rampUsd = rampLoss(economia, owned) / usdUyu
  const totalUsd = entry.setupUsd + rampUsd + ownUsd
  return {
    priceUsd,
    closingUsd,
    rampUsd,
    totalUsd,
    yearlyUsd,
    yieldPct: (100 * savedUsd) / ownUsd,
    roiPct: (100 * profitUsd) / totalUsd,
    paybackMonths: profitUsd > 0 ? totalUsd / (profitUsd / 12) : null,
    setup: owned,
    month: own,
  }
}
