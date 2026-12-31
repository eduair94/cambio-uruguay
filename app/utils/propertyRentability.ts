// Rentabilidad de comprar para alquilar: the public estimate the backend attaches to each sale advert
// (classes/propertyyield/estimate.ts) and the calculator the ficha runs over it in the browser.
//
// Two businesses, never mixed:
//   * annual: the tenant pays rent every month and the ordinary common expenses; the owner pays
//     them only while the home is empty;
//   * summer: the owner rents a few weeks and pays the common expenses all year (the InfoCasas
//     report: in Punta del Este buildings they run about 2 % of the value a year).
// Every default below is either an official rate (with its source) or labelled as an assumption the
// reader changes. Nothing projects price appreciation or rent increases: like buyVsRent.ts, that
// would be an opinion presented as data.

import { publicPresaleSummary, type PublicPresaleSummary } from './presale'

export type RentabilityScope = 'barrio' | 'localidad' | 'departamento'

export interface AnnualRentEstimate {
  rentUsd: number
  /** The range that holds eight known adverts out of ten; null in a row written before 27/12/2026. */
  lowUsd: number | null
  highUsd: number | null
  n: number
  scope: RentabilityScope
  /** Median error of the known adverts whose comparables disagreed as much, in percent. */
  errorPct: number | null
  /** What the advert says a tenant pays today. */
  declaredRentUsd: number | null
  /** The zone has a summer market: year-round adverts are often March-to-December contracts. */
  summerMarket: boolean
  grossPct: number
  /** What is left a year with `DEFAULT_ASSUMPTIONS`, over price plus buying costs. */
  netPct: number | null
}

export const RENTAL_DEAL_WARNINGS = [
  'price_far_below',
  'tenant_inside',
  'wants_updating',
  'expenses_unknown',
  'expenses_high',
  'summer_market',
  'extra_purchase_costs',
  'special_layout',
  'optional_parking',
  'seen_days_ago',
] as const
export type RentalDealWarning = (typeof RENTAL_DEAL_WARNINGS)[number]

/** A rental advert behind the estimate, as the ficha lists it (server/utils/rentComparables.ts). */
export interface RentComparable {
  key: string
  title: string
  place: string
  bedrooms: number | null
  areaM2: number | null
  price: { amount: number; currency: 'USD' | 'UYU' }
  /** What it would ask with the features of the home on sale. */
  adjustedUsd: number
}

/** Why an advert is an opportunity to buy and rent out (classes/propertyyield/deals.ts). */
export interface RentalDeal {
  /** Net yield with `rentUsd`, in percent. */
  score: number
  rentUsd: number
  /** `declared`: what its tenant pays today. `lowest`: the bottom of the estimated range. */
  basis: 'declared' | 'lowest'
  /** The usual net yield of the zone and type, and the adverts behind it. */
  zonePct: number
  zoneN: number
  zoneScope: 'barrio' | 'departamento'
  /** How much less than similar homes it asks; negative when it asks more. */
  priceGapPct: number
  warnings: RentalDealWarning[]
}

export interface SeasonRentEstimate {
  januaryUsd: number
  q25Usd: number
  q75Usd: number
  n: number
  scope: Exclude<RentabilityScope, 'departamento'>
  januaryPct: number
  januaries: number
  februaryUsd: number | null
  reveillonUsd: number | null
}

export interface PropertySaleRentability {
  priceUsd: number
  usdUyu: number
  annual: AnnualRentEstimate | null
  season: SeasonRentEstimate | null
  pricePosition: 'premium' | 'below' | null
  deal: RentalDeal | null
}

/** The two rents an estimate is read with. Two businesses: never added, never one for the other. */
export type RentBasis = 'annual' | 'season'

/** One rent's estimate as the directory shows it: on the card, in the quick view, in the comparison. */
export interface RentFigures {
  basis: RentBasis
  /** Gross share of the asking price: a year of rent, or one January. */
  pct: number
  /** Dollars per month (annual) or for one January (season). */
  incomeUsd: number
  /** Years of rent, or Januaries, that add up to the asking price. Before costs and taxes. */
  payback: number
  /** How many comparable adverts the estimate stands on, and how wide their zone is. */
  n: number
  scope: RentabilityScope
}

export function rentFigures(
  estimate: PropertySaleRentability | null | undefined,
  basis: RentBasis
): RentFigures | null {
  if (basis === 'annual') {
    const annual = estimate?.annual
    return annual
      ? {
          basis,
          pct: annual.grossPct,
          incomeUsd: annual.rentUsd,
          payback: 100 / annual.grossPct,
          n: annual.n,
          scope: annual.scope,
        }
      : null
  }
  const season = estimate?.season
  return season
    ? {
        basis,
        pct: season.januaryPct,
        incomeUsd: season.januaryUsd,
        payback: season.januaries,
        n: season.n,
        scope: season.scope,
      }
    : null
}

/** Dotted projection: the API never returns the stored object whole (propertySalesPrivacy.test.ts). */
export const RENTABILITY_PROJECTION = {
  'rentability.version': 1,
  'rentability.priceUsd': 1,
  'rentability.usdUyu': 1,
  'rentability.pricePosition': 1,
  'rentability.annual.rentUsd': 1,
  'rentability.annual.lowUsd': 1,
  'rentability.annual.highUsd': 1,
  'rentability.annual.n': 1,
  'rentability.annual.scope': 1,
  'rentability.annual.errorPct': 1,
  'rentability.annual.declaredRentUsd': 1,
  'rentability.annual.summerMarket': 1,
  'rentability.annual.grossPct': 1,
  'rentability.annual.netPct': 1,
  'rentability.deal.score': 1,
  'rentability.deal.rentUsd': 1,
  'rentability.deal.basis': 1,
  'rentability.deal.zonePct': 1,
  'rentability.deal.zoneN': 1,
  'rentability.deal.zoneScope': 1,
  'rentability.deal.priceGapPct': 1,
  'rentability.deal.warnings': 1,
  'rentability.season.januaryUsd': 1,
  'rentability.season.q25Usd': 1,
  'rentability.season.q75Usd': 1,
  'rentability.season.n': 1,
  'rentability.season.scope': 1,
  'rentability.season.januaryPct': 1,
  'rentability.season.januaries': 1,
  'rentability.season.februaryUsd': 1,
  'rentability.season.reveillonUsd': 1,
} as const

const positive = (value: unknown, max = 1e9): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= max ? value : null
const scopeOf = (value: unknown): RentabilityScope | null =>
  value === 'barrio' || value === 'localidad' || value === 'departamento' ? value : null

function publicRentalDeal(raw: unknown): RentalDeal | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, any>
  const score = positive(row.score, 100),
    rentUsd = positive(row.rentUsd, 1e6),
    zoneN = positive(row.zoneN, 1e6)
  const share = (value: unknown) =>
    typeof value === 'number' && Math.abs(value) <= 1000 ? value : null
  const zonePct = share(row.zonePct),
    priceGapPct = share(row.priceGapPct)
  if (!score || !rentUsd || !zoneN || zonePct === null || priceGapPct === null) return null
  return {
    score,
    rentUsd,
    basis: row.basis === 'declared' ? 'declared' : 'lowest',
    zonePct,
    zoneN,
    zoneScope: row.zoneScope === 'barrio' ? 'barrio' : 'departamento',
    priceGapPct,
    warnings: RENTAL_DEAL_WARNINGS.filter(
      id => Array.isArray(row.warnings) && row.warnings.includes(id)
    ),
  }
}

/** Rebuilds the stored estimate field by field; anything malformed becomes null, never a guess. */
export function publicRentability(raw: unknown): PropertySaleRentability | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, any>
  const priceUsd = positive(row.priceUsd),
    usdUyu = positive(row.usdUyu, 1000)
  if ((row.version !== 1 && row.version !== 2) || priceUsd === null || usdUyu === null) return null
  let annual: AnnualRentEstimate | null = null
  const a = row.annual
  if (a && typeof a === 'object') {
    const rentUsd = positive(a.rentUsd, 1e6)
    const n = positive(a.n, 1e6),
      grossPct = positive(a.grossPct, 100),
      scope = scopeOf(a.scope)
    if (rentUsd && n && grossPct && scope)
      annual = {
        rentUsd,
        lowUsd: positive(a.lowUsd, 1e6),
        highUsd: positive(a.highUsd, 1e6),
        n,
        scope,
        errorPct: positive(a.errorPct, 100),
        declaredRentUsd: positive(a.declaredRentUsd, 1e6),
        summerMarket: a.summerMarket === true,
        grossPct,
        netPct: typeof a.netPct === 'number' && Math.abs(a.netPct) <= 100 ? a.netPct : null,
      }
  }
  let season: SeasonRentEstimate | null = null
  const s = row.season
  if (s && typeof s === 'object') {
    const januaryUsd = positive(s.januaryUsd, 1e7),
      q25Usd = positive(s.q25Usd, 1e7),
      q75Usd = positive(s.q75Usd, 1e7)
    const n = positive(s.n, 1e6),
      januaryPct = positive(s.januaryPct, 100),
      januaries = positive(s.januaries, 10_000)
    const scope = s.scope === 'barrio' || s.scope === 'localidad' ? s.scope : null
    if (januaryUsd && q25Usd && q75Usd && n && januaryPct && januaries && scope)
      season = {
        januaryUsd,
        q25Usd,
        q75Usd,
        n,
        scope,
        januaryPct,
        januaries,
        februaryUsd: positive(s.februaryUsd, 1e7),
        reveillonUsd: positive(s.reveillonUsd, 1e7),
      }
  }
  if (!annual && !season) return null
  return {
    priceUsd,
    usdUyu,
    annual,
    season,
    pricePosition:
      row.pricePosition === 'premium' || row.pricePosition === 'below' ? row.pricePosition : null,
    deal: annual && publicRentalDeal(row.deal),
  }
}

// ── Official rates and sourced defaults ─────────────────────────────────────────────────────────
export const RENTABILITY_SOURCES = {
  irpf: {
    label: 'DGI — IRPF: rendimientos de capital inmobiliario',
    url: 'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/irpf-rendimientos-capital-inmobiliario-0',
  },
  deductions: {
    label: 'Decreto 148/007 (deducciones del arrendador), IMPO',
    url: 'https://www.impo.com.uy/bases/decretos/148-2007',
  },
  infocasas: {
    label: 'Informe de InfoCasas publicado por El Observador (Café & Negocios)',
    url: 'https://www.elobservador.com.uy/cafe-y-negocios/informe-revela-cuantos-eneros-se-necesita-alquilar-una-propiedad-punta-del-este-recuperar-su-inversion-n6066222',
  },
} as const

/** IRPF Category I: 12 % on rent minus the deductible items, or the 10.5 % withheld on gross rent as final. */
export const IRPF_RENT_RATE = 0.12
export const IRPF_WITHHOLDING_RATE = 0.105
/** InfoCasas report: in Punta del Este buildings common expenses run ~2 % of the value per year. */
export const PUNTA_DEL_ESTE_EXPENSES_PCT = 2

export type TaxMode = 'withholding' | 'net' | 'exempt'

export interface AnnualAssumptions {
  priceUsd: number
  monthlyRentUsd: number
  /** One-off buying costs (ITP, notary, agency fee) as % of the price. */
  purchaseCostsPct: number
  vacancyMonths: number
  /** Agency administration fee, % of the rent collected (VAT included). 0 = you manage it. */
  adminPct: number
  /** Monthly common expenses in USD. The tenant pays them; the owner only while it is empty. */
  expensesUsd: number
  /** Contribución inmobiliaria + impuesto de primaria, USD per year. */
  propertyTaxesUsd: number
  /** Repairs reserve, % of the price per year. An assumption, not a published rate. */
  maintenancePct: number
  taxMode: TaxMode
}

export interface SeasonAssumptions {
  priceUsd: number
  januaryUsd: number
  /** Optional second month (or fortnights) the reader expects to rent. */
  februaryUsd: number
  purchaseCostsPct: number
  /** Agency commission on the summer contract, % of the rent. */
  commissionPct: number
  /** Common expenses the owner pays all year, USD per month. */
  expensesUsd: number
  propertyTaxesUsd: number
  maintenancePct: number
  taxMode: TaxMode
}

export interface ReturnResult {
  grossIncomeUsd: number
  costsUsd: number
  taxUsd: number
  netIncomeUsd: number
  invested: number
  grossPct: number
  netPct: number
  /** Years for the net income to repay price + buying costs. null when the net is not positive. */
  paybackYears: number | null
}

const clamp = (value: number, min: number, max: number) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min

function incomeTax(collected: number, deductible: number, mode: TaxMode): number {
  if (mode === 'exempt' || collected <= 0) return 0
  if (mode === 'withholding') return collected * IRPF_WITHHOLDING_RATE
  return Math.max(0, collected - deductible) * IRPF_RENT_RATE
}

function finish(
  priceUsd: number,
  purchaseCostsPct: number,
  grossIncome: number,
  costs: number,
  tax: number
): ReturnResult {
  const invested = priceUsd * (1 + clamp(purchaseCostsPct, 0, 30) / 100)
  const net = grossIncome - costs - tax
  return {
    grossIncomeUsd: Math.round(grossIncome),
    costsUsd: Math.round(costs),
    taxUsd: Math.round(tax),
    netIncomeUsd: Math.round(net),
    invested: Math.round(invested),
    grossPct: priceUsd > 0 ? (100 * grossIncome) / priceUsd : 0,
    netPct: invested > 0 ? (100 * net) / invested : 0,
    paybackYears: net > 0 ? invested / net : null,
  }
}

export function annualReturn(input: AnnualAssumptions): ReturnResult {
  const price = Math.max(0, input.priceUsd)
  const vacancy = clamp(input.vacancyMonths, 0, 12)
  const collected = Math.max(0, input.monthlyRentUsd) * (12 - vacancy)
  const admin = (collected * clamp(input.adminPct, 0, 50)) / 100
  const expenses = Math.max(0, input.expensesUsd) * vacancy
  const propertyTaxes = Math.max(0, input.propertyTaxesUsd)
  const maintenance = (price * clamp(input.maintenancePct, 0, 10)) / 100
  // Decreto 148/007: the agency fee and contribución/primaria are deductible; repairs are not.
  const tax = incomeTax(collected, admin + propertyTaxes, input.taxMode)
  return finish(
    price,
    input.purchaseCostsPct,
    collected,
    admin + expenses + propertyTaxes + maintenance,
    tax
  )
}

export function seasonReturn(input: SeasonAssumptions): ReturnResult {
  const price = Math.max(0, input.priceUsd)
  const collected = Math.max(0, input.januaryUsd) + Math.max(0, input.februaryUsd)
  const commission = (collected * clamp(input.commissionPct, 0, 50)) / 100
  const expenses = Math.max(0, input.expensesUsd) * 12
  const propertyTaxes = Math.max(0, input.propertyTaxesUsd)
  const maintenance = (price * clamp(input.maintenancePct, 0, 10)) / 100
  // Shorter-than-a-year contracts deduct contribución and primaria only pro rata (Decreto 148/007).
  const months = collected > 0 ? (input.februaryUsd > 0 ? 2 : 1) : 0
  const tax = incomeTax(collected, commission + (propertyTaxes * months) / 12, input.taxMode)
  return finish(
    price,
    input.purchaseCostsPct,
    collected,
    commission + expenses + propertyTaxes + maintenance,
    tax
  )
}

/** Monthly common expenses in USD from the advert's own figure; null when it gave none. */
export function expensesInUsd(
  expenses: { amount: number; currency: 'USD' | 'UYU' } | null | undefined,
  usdUyu: number
): number | null {
  if (!expenses || !(expenses.amount >= 0)) return null
  if (expenses.currency === 'USD') return expenses.amount
  return usdUyu > 0 ? expenses.amount / usdUyu : null
}

export const DEFAULT_ASSUMPTIONS = Object.freeze({
  /** ITP 2 % on the cadastral value, notary 3 % + VAT, agency 3 % + VAT: 7–10 % in practice. */
  purchaseCostsPct: 8,
  vacancyMonths: 1,
  /** In a summer-market zone a year-round contract usually runs March to December. */
  summerMarketVacancyMonths: 2,
  adminPct: 0,
  maintenancePct: 0.5,
  seasonCommissionPct: 0,
  taxMode: 'withholding' as TaxMode,
})

// ── The zone tables of /venta-viviendas-uruguay (components/property-sales/YieldZones.vue) ───────
// The job writes `propertyyieldsnapshots` (classes/propertyyield/estimate.ts); the API returns this
// projection only, rebuilt field by field like the sale rows.
export interface YieldZoneBase {
  department: string
  locality: string
  neighborhood: string
  propertyType: 'casa' | 'apartamento'
  bedrooms: number
  saleN: number
  saleMedianUsd: number
}
export interface AnnualZone extends YieldZoneBase {
  rentN: number
  rentMedianUsd: number
  grossPct: number
}
export interface SeasonZone extends YieldZoneBase {
  seasonN: number
  januaryMedianUsd: number
  januaryPct: number
  januaries: number
}
export interface YieldValidation {
  id: string
  label: string
  reportedPct: number | null
  ourPct: number | null
  saleN: number
  rentN: number
}
/** How far the estimates fell from rents that were known (docs/app/PROPERTY_YIELD.md). */
export interface YieldAccuracy {
  n: number
  medianErrorPct: number
  within20Pct: number
  rangeHoldsPct: number | null
  rows: {
    place: string
    propertyType: 'casa' | 'apartamento'
    n: number
    medianErrorPct: number
    within20Pct: number
  }[]
  /** Against the rent that homes on sale say their tenant pays. Positive bias: we estimate above. */
  rented: { n: number; medianErrorPct: number; biasPct: number } | null
}

export interface PublicYieldSnapshot {
  generatedAt: string
  seasonalReadAt: string | null
  annualZones: AnnualZone[]
  seasonZones: SeasonZone[]
  validation: YieldValidation[]
  coverage: { withAnnual: number; withSeason: number; deals: number }
  accuracy: YieldAccuracy | null
  presale: PublicPresaleSummary | null
}

const text = (value: unknown, max = 120) => (typeof value === 'string' ? value.slice(0, max) : '')
const count = (value: unknown) =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 1e7 ? value : null
const isoDate = (value: unknown) =>
  typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value.slice(0, 40) : null

function zoneBase(row: Record<string, any>): YieldZoneBase | null {
  const bedrooms = count(row.bedrooms),
    saleN = count(row.saleN),
    saleMedianUsd = positive(row.saleMedianUsd)
  const department = text(row.department, 90)
  if (bedrooms === null || !saleN || !saleMedianUsd || !department) return null
  return {
    department,
    locality: text(row.locality, 90),
    neighborhood: text(row.neighborhood, 90),
    propertyType: row.propertyType === 'casa' ? 'casa' : 'apartamento',
    bedrooms,
    saleN,
    saleMedianUsd,
  }
}

function publicAccuracy(raw: unknown): YieldAccuracy | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, any>
  const n = count(row.n),
    medianErrorPct = positive(row.medianErrorPct, 100),
    within20Pct = positive(row.within20Pct, 100)
  if (!n || !medianErrorPct || !within20Pct) return null
  const rentedN = count(row.rented?.n),
    rentedError = positive(row.rented?.medianErrorPct, 100),
    biasPct = row.rented?.biasPct
  return {
    n,
    medianErrorPct,
    within20Pct,
    rangeHoldsPct: positive(row.rangeHoldsPct, 100),
    rows: (Array.isArray(row.rows) ? row.rows : [])
      .slice(0, 20)
      .flatMap((item: Record<string, any>) => {
        const place = text(item?.place, 40),
          known = count(item?.n),
          error = positive(item?.medianErrorPct, 100),
          near = positive(item?.within20Pct, 100)
        return place && known && error && near
          ? [
              {
                place,
                propertyType:
                  item.propertyType === 'casa' ? ('casa' as const) : ('apartamento' as const),
                n: known,
                medianErrorPct: error,
                within20Pct: near,
              },
            ]
          : []
      }),
    rented:
      rentedN && rentedError && typeof biasPct === 'number' && Math.abs(biasPct) <= 100
        ? { n: rentedN, medianErrorPct: rentedError, biasPct }
        : null,
  }
}

export function publicYieldSnapshot(raw: unknown): PublicYieldSnapshot | null {
  if (!raw || typeof raw !== 'object') return null
  const doc = raw as Record<string, any>
  const generatedAt = isoDate(doc.generatedAt)
  if (doc.version !== 1 || !generatedAt) return null
  const list = (value: unknown, limit: number) =>
    (Array.isArray(value) ? value : []).slice(0, limit) as Record<string, any>[]
  const annualZones = list(doc.annualZones, 600).flatMap(row => {
    const base = zoneBase(row),
      rentN = count(row.rentN),
      rentMedianUsd = positive(row.rentMedianUsd, 1e6),
      grossPct = positive(row.grossPct, 100)
    return base && rentN && rentMedianUsd && grossPct
      ? [{ ...base, rentN, rentMedianUsd, grossPct }]
      : []
  })
  const seasonZones = list(doc.seasonZones, 400).flatMap(row => {
    const base = zoneBase(row),
      seasonN = count(row.seasonN),
      januaryMedianUsd = positive(row.januaryMedianUsd, 1e7),
      januaryPct = positive(row.januaryPct, 100),
      januaries = positive(row.januaries, 10_000)
    return base && seasonN && januaryMedianUsd && januaryPct && januaries
      ? [{ ...base, seasonN, januaryMedianUsd, januaryPct, januaries }]
      : []
  })
  const validation = list(doc.validation, 20).flatMap(row => {
    const id = text(row.id, 60),
      label = text(row.label, 200)
    if (!id || !label) return []
    return [
      {
        id,
        label,
        reportedPct: positive(row.reportedPct, 100),
        ourPct: positive(row.ourPct, 100),
        saleN: count(row.saleN) ?? 0,
        rentN: count(row.rentN) ?? 0,
      },
    ]
  })
  return {
    generatedAt,
    seasonalReadAt: isoDate(doc.seasonalReadAt),
    annualZones,
    seasonZones,
    validation,
    coverage: {
      withAnnual: count(doc.coverage?.withAnnual) ?? 0,
      withSeason: count(doc.coverage?.withSeason) ?? 0,
      deals: count(doc.coverage?.deals) ?? 0,
    },
    accuracy: publicAccuracy(doc.accuracy),
    presale: publicPresaleSummary(doc.presale),
  }
}
