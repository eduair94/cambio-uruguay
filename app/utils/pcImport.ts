// «¿Conviene traerla de EE.UU.?»: las piezas de un armado que salen más baratas en Amazon, eBay y
// otras tiendas, puestas en Uruguay por courier, y en cuántas compras conviene repartirlas para pagar
// menos con la franquicia que queda.
//
// Los impuestos salen de `courierImport` y el flete de `cheapestCourierFreight`: acá no se repite
// ninguna regla, sólo se arman los paquetes. Las cifras del régimen se pueden pisar con las de
// `/api/aduana` (`regimeRulesFromPayload`).
import { round } from './calculators'
import { cheapestCourierFreight } from './courierShipping'
import { DEFAULT_REGIME_RULES, FRANCHISE_MAX_SHIPMENTS, type RegimeRules } from './importRules'
import { courierImport } from './importTax'
import {
  PC_USED_MIN_DISCOUNT,
  pcTotals,
  type PcOffer,
  type PcRole,
  type PcSlots,
  type PcStoredOffer,
  type PcUsPrice,
} from './pcBuilder'
import { PHONE_US_SALES_TAX } from './phoneUsPrices'

/**
 * Cuánto pesa cada pieza con su caja, en kilos: una estimación nuestra, para el flete. Mother, fuente,
 * gabinete y cooler no están: pesan mucho para lo que se ahorra.
 */
export const PC_IMPORT_KG: Partial<Readonly<Record<PcRole, number>>> = Object.freeze({
  cpu: 0.3,
  ram: 0.15,
  storage: 0.15,
  gpu: 1.6,
})
export const PC_IMPORT_NAME: Partial<Readonly<Record<PcRole, string>>> = Object.freeze({
  cpu: 'el procesador',
  ram: 'la memoria',
  storage: 'el disco',
  gpu: 'la placa de video',
})
/** Los casilleros están en Miami, y ese impuesto de venta va en la factura que mira la Aduana. */
export const PC_US_SALES_TAX = PHONE_US_SALES_TAX[0]!
/** Por menos de esto no vale el trámite ni la espera, ni gastar otro envío del año en separar. */
export const PC_IMPORT_MIN_SAVING_USD = 15

/** Escritos enteros para que el job de traducción los lea del código. */
const US_WHERE: Readonly<Record<PcUsPrice['store'], { new: string; used: string }>> = {
  amazon: { new: 'Nuevo en Amazon', used: 'Usado en Amazon' },
  ebay: { new: 'Nuevo en eBay', used: 'Usado en eBay' },
  other: { new: 'Nuevo en otra tienda', used: 'Usado o reacondicionado en otra tienda' },
}
export const pcUsWhere = (row: Pick<PcUsPrice, 'store' | 'condition'>): string =>
  US_WHERE[row.store][row.condition === 'new' ? 'new' : 'used']

export interface PcImportItem {
  role: PcRole
  us: PcUsPrice
  /** Lo que sale la oferta de acá, y en qué estado está. */
  localUsd: number
  localCondition?: PcOffer['condition']
}

export interface PcShipment {
  items: PcImportItem[]
  goodsUsd: number
  salesTaxUsd: number
  /** Lo que mira la Aduana: mercadería e impuesto de venta. */
  invoiceUsd: number
  taxUsd: number
  /** Entra sin IVA, por ser de EE.UU. y no pasar el tope. */
  taxFree: boolean
  /** Usa uno de los envíos del año. Si no, paga la prestación única. */
  franchise: boolean
  weightKg: number
  freightUsd: number
  courier: string
  totalUsd: number
  localUsd: number
  savingUsd: number
}

/** Lo que el lector ya usó de su franquicia este año. */
export interface PcFranchiseUsed {
  envios: number
  gastado: number
}
export interface PcImportRules {
  rules?: RegimeRules
  today?: Date
  used?: PcFranchiseUsed
}

/**
 * Un paquete con esas piezas, con franquicia o pagando la prestación única. Null: no hay nada para
 * traer, o no entra en el régimen postal.
 */
export function pcShipment(
  items: readonly PcImportItem[],
  { rules = DEFAULT_REGIME_RULES, today }: PcImportRules = {},
  franchise = true
): PcShipment | null {
  if (!items.length) return null
  const sum = (of: (item: PcImportItem) => number) =>
    round(items.reduce((total, item) => total + of(item), 0))
  const goodsUsd = sum(item => item.us.usd)
  const salesTaxUsd = round((goodsUsd * PC_US_SALES_TAX.pct) / 100)
  const weightKg = sum(item => PC_IMPORT_KG[item.role] ?? 1)
  const freight = cheapestCourierFreight(weightKg, { completeOnly: true })
  const tax = courierImport(
    {
      value: goodsUsd,
      salesTax: salesTaxUsd,
      origin: 'usa',
      weightKg,
      useFranchise: franchise,
      today,
    },
    rules
  )
  if (!freight || tax.regime === 'general') return null
  const invoiceUsd = round(goodsUsd + salesTaxUsd)
  const totalUsd = round(invoiceUsd + tax.totalTax + freight.totalUsd)
  const localUsd = sum(item => item.localUsd)
  return {
    items: [...items],
    goodsUsd,
    salesTaxUsd,
    invoiceUsd,
    taxUsd: tax.totalTax,
    taxFree: tax.ivaExempt,
    franchise,
    weightKg,
    freightUsd: freight.totalUsd,
    courier: freight.name,
    totalUsd,
    localUsd,
    savingUsd: round(localUsd - totalUsd),
  }
}

/** Una compra que paga el IVA por unos dólares: conviene buscar otra oferta del mismo modelo. */
const NEAR_CAP = 0.1
/** Por cuántos dólares pasa del tope sin impuestos una compra de ese valor, si son pocos. */
export function pcNearCapUsd(goodsUsd: number, rules: RegimeRules = DEFAULT_REGIME_RULES): number {
  const cap = rules.usaIvaExemptionUsd
  const over = goodsUsd * (1 + PC_US_SALES_TAX.pct / 100) - cap
  return over > 0 && over <= cap * NEAR_CAP ? Math.ceil(over) : 0
}

/** Las piezas del armado que se consiguen allá, en el orden del armado. */
export const pcImportItems = (slots: PcSlots): PcImportItem[] =>
  (Object.entries(slots) as [PcRole, NonNullable<PcSlots[PcRole]>][]).flatMap(([role, slot]) =>
    slot.us && !slot.owned && PC_IMPORT_KG[role]
      ? [
          {
            role,
            us: slot.us,
            localUsd: slot.offer.priceUsd,
            localCondition: slot.offer.condition,
          },
        ]
      : []
  )

// ── En cuántas compras ─────────────────────────────────────────────────────

export interface PcImportPlan {
  /** Una compra cada uno, con su guía: primero lo que entra sin impuestos. */
  shipments: PcShipment[]
  items: PcImportItem[]
  goodsUsd: number
  salesTaxUsd: number
  taxUsd: number
  freightUsd: number
  totalUsd: number
  localUsd: number
  savingUsd: number
  /** Lo que gasta de la franquicia del año. */
  franchises: number
  franchiseUsd: number
  /** Las mismas piezas en un solo paquete. Null: ya es uno solo, o juntas no entran. */
  togetherUsd: number | null
}

function planOf(shipments: readonly PcShipment[], togetherUsd: number | null): PcImportPlan {
  const sum = (of: (shipment: PcShipment) => number) =>
    round(shipments.reduce((total, shipment) => total + of(shipment), 0))
  const franchised = (shipment: PcShipment) => Number(shipment.franchise)
  return {
    shipments: [...shipments].sort((a, b) => a.taxUsd - b.taxUsd || a.invoiceUsd - b.invoiceUsd),
    items: shipments.flatMap(shipment => shipment.items),
    goodsUsd: sum(shipment => shipment.goodsUsd),
    salesTaxUsd: sum(shipment => shipment.salesTaxUsd),
    taxUsd: sum(shipment => shipment.taxUsd),
    freightUsd: sum(shipment => shipment.freightUsd),
    totalUsd: sum(shipment => shipment.totalUsd),
    localUsd: sum(shipment => shipment.localUsd),
    savingUsd: sum(shipment => shipment.savingUsd),
    franchises: sum(franchised),
    franchiseUsd: sum(shipment => franchised(shipment) * shipment.invoiceUsd),
    togetherUsd: shipments.length > 1 ? togetherUsd : null,
  }
}

/** Todas las formas de repartir piezas en grupos. Con cuatro son quince. */
function groupings(items: readonly PcImportItem[]): PcImportItem[][][] {
  if (!items.length) return [[]]
  const [first, ...rest] = items as [PcImportItem, ...PcImportItem[]]
  return groupings(rest).flatMap(groups => [
    [[first], ...groups],
    ...groups.map((group, index) =>
      groups.map((other, at) => (at === index ? [first, ...group] : other))
    ),
  ])
}

/**
 * La forma más barata de traer TODAS esas piezas: cómo se reparten y qué compras usan la franquicia
 * que queda. Un paquete de más tiene que ahorrar lo suyo. Null: alguna no entra en el régimen postal.
 */
export function pcPurchasePlan(
  items: readonly PcImportItem[],
  options: PcImportRules = {}
): PcImportPlan | null {
  if (!items.length) return null
  const { rules = DEFAULT_REGIME_RULES, used } = options
  const left = {
    shipments: FRANCHISE_MAX_SHIPMENTS - (used?.envios ?? 0),
    usd: rules.franchiseAnnualUsd - (used?.gastado ?? 0),
  }
  const costOf = (plan: PcImportPlan) =>
    plan.totalUsd + plan.shipments.length * PC_IMPORT_MIN_SAVING_USD
  const cheapest = (groups: PcImportItem[][]): PcImportPlan | null => {
    let best: PcImportPlan | null = null
    for (let mask = 0; mask < 1 << groups.length; mask++) {
      const shipments = groups.flatMap(
        (group, index) => pcShipment(group, options, !!(mask & (1 << index))) ?? []
      )
      if (shipments.length < groups.length) return null
      const plan = planOf(shipments, null)
      if (plan.franchises > left.shipments || plan.franchiseUsd > left.usd) continue
      if (!best || plan.totalUsd < best.totalUsd) best = plan
    }
    return best
  }
  let best: PcImportPlan | null = null
  for (const groups of groupings(items)) {
    const plan = cheapest(groups)
    if (plan && (!best || costOf(plan) < costOf(best))) best = plan
  }
  return best && planOf(best.shipments, cheapest([[...items]])?.totalUsd ?? null)
}

/** Una usada de allá en lugar de una nueva de acá tiene que costar bastante menos para recomendarla. */
const worthTheSwap = ({ us, localUsd, localCondition }: PcImportItem): boolean =>
  us.condition === 'new' ||
  localCondition !== 'new' ||
  us.usd <= localUsd * (1 - PC_USED_MIN_DISCOUNT)

/** Qué piezas conviene traer y en cuántas compras: lo que más baja el total. */
export function pcImportPlan(slots: PcSlots, options?: PcImportRules): PcImportPlan | null {
  const items = pcImportItems(slots).filter(worthTheSwap)
  const gainOf = (plan: PcImportPlan) =>
    plan.savingUsd - plan.shipments.length * PC_IMPORT_MIN_SAVING_USD
  let best: PcImportPlan | null = null
  for (let mask = 1; mask < 1 << items.length; mask++) {
    const plan = pcPurchasePlan(
      items.filter((_, index) => mask & (1 << index)),
      options
    )
    if (plan && gainOf(plan) >= 0 && (!best || gainOf(plan) > gainOf(best))) best = plan
  }
  return best
}

export interface PcFullTotals {
  usd: number
  uyu: number
  toBuy: number
  /** Cómo se trae lo marcado. */
  plan: PcImportPlan | null
  /** Algo de lo marcado no entra en el régimen postal: se cuenta todo al precio de acá. */
  tooBig: boolean
}
/** El total del armado: lo que se compra acá y lo de EE.UU. ya puesto en Uruguay. */
export function pcFullTotals(slots: PcSlots, options?: PcImportRules): PcFullTotals {
  const brought = pcImportItems(slots).filter(item => slots[item.role]?.brought)
  const plan = pcPurchasePlan(brought, options)
  const tooBig = !plan && brought.length > 0
  const here = pcTotals(
    tooBig
      ? Object.fromEntries(
          Object.entries(slots).map(([role, slot]) => [role, { ...slot, brought: false }])
        )
      : slots
  )
  const [any] = Object.values(slots)
  const rate = any ? any.offer.priceUyu / any.offer.priceUsd : 0
  return {
    usd: Math.round(here.usd + (plan?.totalUsd ?? 0)),
    uyu: Math.round(here.uyu + (plan?.totalUsd ?? 0) * rate),
    toBuy: here.toBuy + (plan?.items.length ?? 0),
    plan,
    tooBig,
  }
}

// ── El cuadro del análisis ─────────────────────────────────────────────────

/** Un modelo en EE.UU. contra lo más barato del mismo estado acá, trayéndolo solo. */
export interface PcImportRow {
  slug: string
  role: PcRole
  label: string
  store: PcUsPrice['store']
  seller?: string
  condition: PcUsPrice['condition']
  url: string
  usUsd: number
  landedUsd: number
  taxFree: boolean
  localUsd: number
  savingUsd: number
}

/**
 * Una placa que ya no se fabrica se sigue ofreciendo «nueva» acá a cinco o diez veces lo que se pide
 * por la misma usada (GTX 1050 Ti, 23/12/2026). Nadie la paga, así que no es un ahorro traerla.
 */
const NEW_OVER_USED_MAX = 2.5

/**
 * Nuevo contra nuevo y usado contra usado; de cada modelo, la opción que más ahorra. De la que más
 * conviene traer a la que menos.
 */
export function pcImportRows(
  abroad: readonly PcUsPrice[],
  offers: readonly Pick<
    PcStoredOffer | PcOffer,
    'slug' | 'condition' | 'priceUsd' | 'credible' | 'currencyInferred'
  >[],
  rules?: PcImportRules
): PcImportRow[] {
  const local = new Map<string, number>()
  for (const offer of offers) {
    if (!offer.credible || offer.currencyInferred) continue
    const id = `${offer.slug}|${offer.condition}`
    local.set(id, Math.min(local.get(id) ?? Infinity, offer.priceUsd))
  }
  const best = new Map<string, PcImportRow>()
  for (const us of abroad) {
    const localUsd = local.get(`${us.slug}|${us.condition}`)
    const localUsed = local.get(`${us.slug}|used`) ?? Infinity
    if (us.condition === 'new' && localUsd && localUsd > localUsed * NEW_OVER_USED_MAX) continue
    const shipment = localUsd && pcShipment([{ role: us.role, us, localUsd }], rules)
    if (!shipment) continue
    const row: PcImportRow = {
      slug: us.slug,
      role: us.role,
      label: us.label,
      store: us.store,
      ...(us.seller ? { seller: us.seller } : {}),
      condition: us.condition,
      url: us.url,
      usUsd: us.usd,
      landedUsd: Math.round(shipment.totalUsd),
      taxFree: shipment.taxFree,
      localUsd,
      savingUsd: Math.round(shipment.savingUsd),
    }
    if (row.savingUsd > (best.get(us.slug)?.savingUsd ?? -Infinity)) best.set(us.slug, row)
  }
  return [...best.values()].sort((a, b) => b.savingUsd - a.savingUsd)
}
