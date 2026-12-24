// «¿Conviene traerla de EE.UU.?»: las piezas de un armado que salen más baratas en Amazon o eBay,
// puestas en Uruguay por courier con la franquicia anual.
//
// Los impuestos salen de `courierImport` y el flete de `cheapestCourierFreight`: acá no se repite
// ninguna regla, sólo se arma el paquete. Las cifras del régimen se pueden pisar con las de
// `/api/aduana` (`regimeRulesFromPayload`).
import { round } from './calculators'
import { cheapestCourierFreight } from './courierShipping'
import { DEFAULT_REGIME_RULES, type RegimeRules } from './importRules'
import { courierImport } from './importTax'
import {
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
/** Por menos de esto no vale el trámite ni la espera. */
export const PC_IMPORT_MIN_SAVING_USD = 15

export const PC_US_STORE: Readonly<Record<PcUsPrice['store'], string>> = Object.freeze({
  amazon: 'Amazon',
  ebay: 'eBay',
})
/** «nuevo en Amazon», «usado en eBay». */
/** Escritos enteros para que el job de traducción los lea del código. */
const US_WHERE: Readonly<Record<PcUsPrice['store'], { new: string; used: string }>> = {
  amazon: { new: 'Nuevo en Amazon', used: 'Usado en Amazon' },
  ebay: { new: 'Nuevo en eBay', used: 'Usado en eBay' },
}
export const pcUsWhere = (row: Pick<PcUsPrice, 'store' | 'condition'>): string =>
  US_WHERE[row.store][row.condition === 'new' ? 'new' : 'used']

export interface PcImportItem {
  role: PcRole
  us: PcUsPrice
  /** Lo que sale la oferta de acá. */
  localUsd: number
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
  weightKg: number
  freightUsd: number
  courier: string
  totalUsd: number
  localUsd: number
  savingUsd: number
}

interface PcImportRules {
  rules?: RegimeRules
  today?: Date
}

/** Un paquete con esas piezas. Null: no hay nada para traer, o no entra en el régimen postal. */
export function pcShipment(
  items: readonly PcImportItem[],
  { rules = DEFAULT_REGIME_RULES, today }: PcImportRules = {}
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
      useFranchise: true,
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
    weightKg,
    freightUsd: freight.totalUsd,
    courier: freight.name,
    totalUsd,
    localUsd,
    savingUsd: round(localUsd - totalUsd),
  }
}

/** Las piezas del armado que se consiguen allá, en el orden del armado. */
export const pcImportItems = (slots: PcSlots): PcImportItem[] =>
  (Object.entries(slots) as [PcRole, NonNullable<PcSlots[PcRole]>][]).flatMap(([role, slot]) =>
    slot.us && !slot.owned && PC_IMPORT_KG[role]
      ? [{ role, us: slot.us, localUsd: slot.offer.priceUsd }]
      : []
  )

/** El paquete con lo que el lector marcó para traer. */
export const pcBroughtShipment = (slots: PcSlots, rules?: PcImportRules): PcShipment | null =>
  pcShipment(
    pcImportItems(slots).filter(item => slots[item.role]?.brought),
    rules
  )

/** De todas las combinaciones que entran sin IVA, la que más baja el total. */
export function pcImportPlan(slots: PcSlots, rules?: PcImportRules): PcShipment | null {
  const items = pcImportItems(slots)
  let best: PcShipment | null = null
  for (let mask = 1; mask < 1 << items.length; mask++) {
    const shipment = pcShipment(
      items.filter((_, index) => mask & (1 << index)),
      rules
    )
    if (!shipment?.taxFree || shipment.savingUsd < PC_IMPORT_MIN_SAVING_USD) continue
    if (!best || shipment.savingUsd > best.savingUsd) best = shipment
  }
  return best
}

export interface PcFullTotals {
  usd: number
  uyu: number
  toBuy: number
  shipment: PcShipment | null
  /** Lo marcado para traer no entra en el régimen postal: se cuenta al precio de acá. */
  tooBig: boolean
}
/** El total del armado: lo que se compra acá y el paquete de EE.UU. ya puesto en Uruguay. */
export function pcFullTotals(slots: PcSlots, rules?: PcImportRules): PcFullTotals {
  const shipment = pcBroughtShipment(slots, rules)
  const tooBig = !shipment && Object.values(slots).some(slot => slot.brought)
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
    usd: Math.round(here.usd + (shipment?.totalUsd ?? 0)),
    uyu: Math.round(here.uyu + (shipment?.totalUsd ?? 0) * rate),
    toBuy: here.toBuy + (shipment?.items.length ?? 0),
    shipment,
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
