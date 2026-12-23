// «¿Cuánto pagaría una automotora?» del lado del sitio: leer lo que dejó el backend
// (classes/autos/dealerOffer.ts) sin confiar en la base, nombrar cada pieza en español, y la misma
// cuenta para un auto que NO está en el directorio (el de quien quiere vender el suyo a una
// automotora, /vender-mi-auto-a-automotoras).
//
// La cuenta de un auto del directorio la hace el backend y viaja en `carcatalog.dealerOffer`; acá sólo
// se repite para el auto del formulario, y `app/tests/unit/carDealerOfferParity.test.ts` verifica que
// las dos den lo mismo con los mismos datos.
import type {
  PublicCarDamageKind,
  PublicCarDamageZone,
  PublicCarDealerFit,
  PublicCarDealerOffer,
  PublicCarListing,
  PublicCarMarketRow,
  PublicCarMarketSnapshot,
  PublicCarPhotoInspection,
  PublicCarReportSnapshot,
  PublicCarRiskCategoryStat,
} from './carsPublic'
import { CAR_VALUATION_PATH } from './carsValuation'
import { leadDeskLink } from './propertyLeads'

/**
 * La lista para automotoras: la mesa de contactos de autos ya filtrada en particulares que piden hasta
 * 25 % arriba de lo que pagaría una automotora (con ese filtro ordena por cercanía).
 */
export const CAR_DEALER_LEADS_PATH = leadDeskLink('autos', {
  sellerType: 'private',
  fit: 'negociable',
})
/** Quien quiere vender su auto a una automotora: cuánto le pagarían y dejar el pedido. */
export const CAR_SELL_TO_DEALERS_PATH = CAR_VALUATION_PATH

/** Espejo de DEALER_OFFER_POLICY (classes/autos/dealerOffer.ts); la paridad la vigila un test. */
export const CAR_DEALER_OFFER_POLICY = {
  margin: { low: 0.08, high: 0.15 },
  monthlyCapitalRate: 0.01,
  fallbackHoldingDays: 45,
  preparationBaseUsd: 250,
  partsIndexBounds: [0.6, 2.5] as const,
  minimumCohort: 5,
  maximumKmAdjustment: 0.25,
  minimumNegotiationChanges: 50,
  dealerPremiumBounds: [0, 0.3] as const,
  minimumDamageAdverts: 10,
  leveItemFallbackUsd: 300,
  fit: { cerca: 0.1, negociable: 0.25 },
} as const

export const CAR_DAMAGE_ZONE_LABELS: Record<PublicCarDamageZone, string> = {
  paragolpes_delantero: 'paragolpes delantero',
  paragolpes_trasero: 'paragolpes trasero',
  capot: 'capó',
  techo: 'techo',
  baul: 'baúl',
  puerta: 'puerta',
  guardabarros: 'guardabarros',
  lateral: 'lateral',
  zocalo: 'zócalo',
  optica: 'óptica',
  parabrisas: 'parabrisas',
  vidrio: 'vidrio',
  espejo: 'espejo',
  llanta: 'llanta',
  interior: 'interior',
  tablero: 'tablero',
  motor: 'motor',
}

export const CAR_DAMAGE_KIND_LABELS: Record<PublicCarDamageKind, string> = {
  abolladura: 'Abolladura',
  rayon: 'Rayón',
  pintura: 'Pintura saltada o distinta',
  oxido: 'Óxido',
  rotura: 'Rotura',
  pieza_faltante: 'Pieza que falta',
  vidrio_roto: 'Vidrio roto',
  desgaste: 'Desgaste',
  golpe_estructural: 'Golpe estructural',
  airbag: 'Airbag disparado',
}

export const CAR_DEALER_FIT_LABELS: Record<PublicCarDealerFit, string> = {
  debajo: 'Pide menos que eso',
  cerca: 'Cerca (hasta 10 % arriba)',
  negociable: 'Negociable (hasta 25 % arriba)',
  lejos: 'Lejos (más de 25 % arriba)',
}

export const CAR_DEALER_FITS: readonly PublicCarDealerFit[] = [
  'debajo',
  'cerca',
  'negociable',
  'lejos',
]

/** «12 % debajo» / «8 % arriba»: lo que pide contra el punto medio, en una etiqueta corta. */
export function carDealerGapText(gap: number): string {
  const value = (Math.abs(gap) * 100).toLocaleString('es-UY', { maximumFractionDigits: 0 })
  return gap <= 0 ? `${value} % debajo` : `${value} % arriba`
}

/** Color del rótulo de la distancia. «Lejos» va neutro: no es un error, es un precio de particular. */
export function carDealerFitColor(fit: PublicCarDealerFit): string | undefined {
  if (fit === 'debajo' || fit === 'cerca') return 'success'
  if (fit === 'negociable') return 'info'
  return undefined
}

/** Lo que acompaña a la oferta de un aviso cuya moneda se dedujo: la ficha y la vista rápida lo dicen igual. */
export const CAR_DEALER_INFERRED_NOTE =
  'El aviso no dice la moneda y la dedujimos comparando con autos iguales: si el vendedor pide pesos y no dólares (o al revés), esta cuenta no vale.'

/** Por qué un aviso del directorio no tiene oferta: la ficha y la vista rápida lo dicen igual. */
export function carDealerNoOfferReason(car: PublicCarListing): string {
  if (car.risks.length || car.flags.length)
    return 'Este aviso declara algo (deuda, papeles, choque…) que cambia lo que vale según cuánto sea, y eso no está en el aviso: no se estima un número.'
  return `No hay avisos suficientes del ${car.brand} ${car.model} ${car.year} para estimarlo.`
}

/** «Abolladura en el paragolpes delantero»: un daño de la revisión de fotos, en palabras. */
const FEMININE_ZONES: ReadonlySet<PublicCarDamageZone> = new Set(['puerta', 'optica', 'llanta'])
export function carDamageText(item: PublicCarPhotoInspection['items'][number]): string {
  const article = FEMININE_ZONES.has(item.zone) ? 'la' : 'el'
  const where =
    item.kind === 'airbag' ? 'el habitáculo' : `${article} ${CAR_DAMAGE_ZONE_LABELS[item.zone]}`
  return `${CAR_DAMAGE_KIND_LABELS[item.kind]} en ${where}`
}

const ZONES = Object.keys(CAR_DAMAGE_ZONE_LABELS) as PublicCarDamageZone[]
const KINDS = Object.keys(CAR_DAMAGE_KIND_LABELS) as PublicCarDamageKind[]

const num = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null
const round100 = (value: number): number => Math.round(value / 100) * 100
const round3 = (value: number): number => Math.round(value * 1000) / 1000
const clamp = (value: number, [low, high]: readonly [number, number]): number =>
  Math.min(high, Math.max(low, value))

export function carDealerFitOf(gap: number): PublicCarDealerFit {
  if (gap <= 0) return 'debajo'
  if (gap <= CAR_DEALER_OFFER_POLICY.fit.cerca) return 'cerca'
  if (gap <= CAR_DEALER_OFFER_POLICY.fit.negociable) return 'negociable'
  return 'lejos'
}

/** La oferta guardada, revalidada campo por campo: lo que no cierra no se publica. */
export function carDealerOfferRow(raw: any): PublicCarDealerOffer | null {
  if (!raw || raw.version !== 1) return null
  const low = num(raw.low)
  const mid = num(raw.mid)
  const high = num(raw.high)
  const gap = num(raw.gap)
  if (low === null || mid === null || high === null || gap === null || !(low > 0)) return null
  if (!(low <= mid && mid <= high)) return null
  const n = (value: unknown, fallback = 0): number => num(value) ?? fallback
  const level = ['ninguno', 'leve', 'grave', 'sin_revisar'].includes(raw.damage?.level)
    ? raw.damage.level
    : 'sin_revisar'
  return {
    version: 1,
    low,
    mid,
    high,
    gap,
    fit: carDealerFitOf(gap),
    value: {
      usd: n(raw.value?.usd),
      basis: raw.value?.basis === 'version' ? 'version' : 'year',
      n: n(raw.value?.n),
      kmFactor: num(raw.value?.kmFactor),
    },
    dealerPremium: {
      share: n(raw.dealerPremium?.share),
      basis: raw.dealerPremium?.basis === 'model' ? 'model' : 'market',
      cohorts: num(raw.dealerPremium?.cohorts),
    },
    listUsd: n(raw.listUsd),
    negotiationCut: n(raw.negotiationCut),
    resaleUsd: n(raw.resaleUsd),
    holding: {
      days: n(raw.holding?.days),
      measured: raw.holding?.measured === true,
      monthlyRate: n(raw.holding?.monthlyRate),
      usd: n(raw.holding?.usd),
    },
    preparation: {
      usd: n(raw.preparation?.usd),
      baseUsd: n(raw.preparation?.baseUsd),
      partsIndex: num(raw.preparation?.partsIndex),
    },
    damage: {
      level,
      share: n(raw.damage?.share),
      adverts: n(raw.damage?.adverts),
      usd: n(raw.damage?.usd),
    },
    margin: { low: n(raw.margin?.low), high: n(raw.margin?.high) },
    saysNegotiable: raw.saysNegotiable === true,
  }
}

/** Lo que se vio en las fotos, con cada foto pasada por el filtro de host de su fuente. */
export function carPhotoInspectionRow(
  raw: any,
  safePicture: (url: unknown) => string | null
): PublicCarPhotoInspection | null {
  if (!raw || !Array.isArray(raw.items)) return null
  const items: PublicCarPhotoInspection['items'] = []
  for (const item of raw.items.slice(0, 6)) {
    const picture = safePicture(item?.picture)
    const zone = ZONES.find(entry => entry === item?.zone)
    const kind = KINDS.find(entry => entry === item?.kind)
    if (!picture || !zone || !kind) continue
    items.push({ picture, zone, kind, severity: item.severity === 'grave' ? 'grave' : 'leve' })
  }
  if (raw.items.length && !items.length) return null
  const damage = ['ninguno', 'leve', 'grave', 'no_se_ve'].includes(raw.damage)
    ? raw.damage
    : 'no_se_ve'
  return {
    readAt: String(raw.readAt ?? ''),
    photos: num(raw.photos) ?? 0,
    damage: items.length ? damage : damage === 'no_se_ve' ? 'no_se_ve' : 'ninguno',
    items,
  }
}

/** Lo que hace falta para la cuenta, sacado de los snapshots que ya existen. */
export interface CarDealerOfferInputs {
  market: PublicCarMarketSnapshot
  report: PublicCarReportSnapshot | null
  partsIndex: number | null
  riskCategories: readonly PublicCarRiskCategoryStat[]
}

export interface CarDealerOfferSubject {
  marketSlug: string
  year: number
  km: number | null
  trim: string | null
  engine: string | null
  transmission: string | null
  /** Lo que pide (o pediría) el vendedor; sin precio se compara contra el valor de mercado. */
  priceUsd: number | null
  damage: 'ninguno' | 'leve' | 'grave' | 'sin_revisar'
  damageItems?: number
}

function cohortOf(
  subject: CarDealerOfferSubject,
  market: PublicCarMarketSnapshot
): { row: PublicCarMarketRow; basis: 'version' | 'year' } | null {
  const min = CAR_DEALER_OFFER_POLICY.minimumCohort
  const version = market.rows.find(
    row =>
      row.year === subject.year &&
      row.n >= min &&
      row.trim === subject.trim &&
      row.engine === subject.engine &&
      row.transmission === subject.transmission
  )
  if (version) return { row: version, basis: 'version' }
  const year = market.years.find(row => row.year === subject.year && row.n >= min)
  return year ? { row: year, basis: 'year' } : null
}

/**
 * La misma cuenta del backend para un auto suelto. Null si su año no junta avisos, si el daño grave
 * no tiene con qué valuarse o si la cuenta no deja nada positivo.
 */
export function estimateCarDealerOffer(
  subject: CarDealerOfferSubject,
  inputs: CarDealerOfferInputs
): PublicCarDealerOffer | null {
  const policy = CAR_DEALER_OFFER_POLICY
  const cohort = cohortOf(subject, inputs.market)
  if (!cohort || !(cohort.row.median >= 1_000)) return null
  const data = inputs.report?.data ?? null
  const kmEffect = data?.valuation?.km.value ?? null
  let kmFactor: number | null = null
  if (kmEffect != null && subject.km !== null && cohort.row.kmMedian > 0) {
    const raw = (1 - kmEffect) ** ((subject.km - cohort.row.kmMedian) / 10_000)
    kmFactor = round3(clamp(raw, [1 - policy.maximumKmAdjustment, 1 + policy.maximumKmAdjustment]))
  }
  const value = cohort.row.median * (kmFactor ?? 1)
  const own = data?.sellerGaps?.models.find(entry => entry.marketSlug === subject.marketSlug)
  const premium = round3(
    clamp(own ? own.gap : (data?.sellerGaps?.median ?? 0), policy.dealerPremiumBounds)
  )
  const list = value * (1 + premium)
  const negotiation = data?.negotiation
  const cut =
    negotiation &&
    negotiation.changed >= policy.minimumNegotiationChanges &&
    negotiation.medianCut !== null
      ? negotiation.medianCut
      : 0
  const resale = list * (1 - cut)
  const rotation = data?.rotation
  const measured =
    !!rotation?.measurable && typeof rotation.medianDays === 'number' && rotation.medianDays > 0
  const days = measured ? Math.round(rotation!.medianDays!) : policy.fallbackHoldingDays
  const parts = inputs.partsIndex === null ? 1 : clamp(inputs.partsIndex, policy.partsIndexBounds)
  const stat = (category: 'siniestro' | 'reparaciones') => {
    const found = inputs.riskCategories.find(entry => entry.category === category)
    return found &&
      found.medianGap !== null &&
      found.medianGap < 0 &&
      found.measured >= policy.minimumDamageAdverts
      ? found
      : null
  }
  let share = 0
  let adverts = 0
  let damageUsd = 0
  if (subject.damage === 'grave') {
    const severe = stat('siniestro')
    if (!severe) return null
    share = round3(-severe.medianGap!)
    adverts = severe.measured
    damageUsd = resale * share
  } else if (subject.damage === 'leve') {
    const minor = stat('reparaciones')
    if (minor) {
      share = round3(-minor.medianGap!)
      adverts = minor.measured
      damageUsd = resale * share
    } else {
      damageUsd = (subject.damageItems ?? 1) * policy.leveItemFallbackUsd * parts
    }
  }
  const holdingUsd = resale * policy.monthlyCapitalRate * (days / 30)
  const preparationUsd = policy.preparationBaseUsd * parts
  const offerAt = (margin: number): number =>
    resale * (1 - margin) - holdingUsd - preparationUsd - damageUsd
  const low = round100(offerAt(policy.margin.high))
  const high = round100(offerAt(policy.margin.low))
  const mid = round100(offerAt((policy.margin.low + policy.margin.high) / 2))
  if (!(low > 0) || !(mid > 0)) return null
  const gap = round3((subject.priceUsd ?? value) / mid - 1)
  return {
    version: 1,
    low,
    mid,
    high,
    gap,
    fit: carDealerFitOf(gap),
    value: { usd: Math.round(value), basis: cohort.basis, n: cohort.row.n, kmFactor },
    dealerPremium: {
      share: premium,
      basis: own ? 'model' : 'market',
      cohorts: own ? own.cohorts : null,
    },
    listUsd: Math.round(list),
    negotiationCut: round3(cut),
    resaleUsd: Math.round(resale),
    holding: {
      days,
      measured,
      monthlyRate: policy.monthlyCapitalRate,
      usd: Math.round(holdingUsd),
    },
    preparation: {
      usd: Math.round(preparationUsd),
      baseUsd: policy.preparationBaseUsd,
      partsIndex: inputs.partsIndex === null ? null : round3(inputs.partsIndex),
    },
    damage: { level: subject.damage, share, adverts, usd: Math.round(damageUsd) },
    margin: { ...policy.margin },
    saysNegotiable: false,
  }
}

export type CarDealerOfferBasis = 'medido' | 'supuesto' | 'mixto'

/** Un renglón de la cuenta: qué es, cuánto suma o resta y si sale de lo medido o de un supuesto. */
export interface CarDealerOfferStep {
  key: string
  label: string
  /** Dólares; negativo = lo que se resta. `null` en los renglones que son un total. */
  usd: number | null
  total?: boolean
  basis: CarDealerOfferBasis | null
  note: string
}

const pct = (share: number): string =>
  `${(share * 100).toLocaleString('es-UY', { maximumFractionDigits: 1 })} %`
const usdText = (value: number): string => `US$ ${Math.round(value).toLocaleString('es-UY')}`

/**
 * La cuenta entera, en el orden en que se hace, para la ficha y para el formulario del vendedor: la
 * misma lista en los dos lados para que ninguno explique la cuenta con otras palabras.
 */
export function carDealerOfferSteps(offer: PublicCarDealerOffer): CarDealerOfferStep[] {
  const steps: CarDealerOfferStep[] = []
  const { value, dealerPremium, holding, preparation, damage, margin } = offer
  steps.push({
    key: 'value',
    label: 'Precio de mercado de este auto',
    usd: value.usd,
    basis: 'medido',
    note:
      `Mediana de ${value.n} avisos limpios del mismo ${value.basis === 'version' ? 'año y versión' : 'año'}` +
      (value.kmFactor !== null && value.kmFactor !== 1
        ? `, corregida por sus kilómetros (×${value.kmFactor.toLocaleString('es-UY')}).`
        : '.'),
  })
  steps.push({
    key: 'premium',
    label: 'Lo que pide de más una automotora',
    usd: offer.listUsd - value.usd,
    basis: 'medido',
    note:
      `${pct(dealerPremium.share)} más que un particular por el mismo ` +
      (dealerPremium.basis === 'model'
        ? `modelo y año (${dealerPremium.cohorts ?? 'varios'} años comparados).`
        : 'auto, mediana de todos los modelos (este no junta avisos de los dos lados).'),
  })
  steps.push({
    key: 'list',
    label: 'Precio al que lo publicaría',
    usd: offer.listUsd,
    total: true,
    basis: null,
    note: '',
  })
  if (offer.negotiationCut > 0) {
    steps.push({
      key: 'cut',
      label: 'Rebaja hasta venderlo',
      usd: offer.resaleUsd - offer.listUsd,
      basis: 'medido',
      note: `Lo que se rebaja un aviso cuando se rebaja: mediana de ${pct(offer.negotiationCut)}.`,
    })
  }
  steps.push({
    key: 'resale',
    label: 'A cuánto lo vendería',
    usd: offer.resaleUsd,
    total: true,
    basis: null,
    note: '',
  })
  steps.push({
    key: 'margin',
    label: 'Margen de la automotora',
    usd: -Math.round(offer.resaleUsd * ((margin.low + margin.high) / 2)),
    basis: 'supuesto',
    note: `Entre ${pct(margin.low)} y ${pct(margin.high)} de la venta: es lo que abre el rango.`,
  })
  steps.push({
    key: 'holding',
    label: 'Plata parada hasta venderlo',
    usd: -holding.usd,
    basis: holding.measured ? 'mixto' : 'supuesto',
    note:
      `${holding.days} días ${holding.measured ? '(lo que tarda en irse un aviso, medido)' : '(supuesto: lo que tarda una automotora en revenderlo no se puede medir con los avisos)'}` +
      ` a ${pct(holding.monthlyRate)} por mes.`,
  })
  steps.push({
    key: 'preparation',
    label: 'Preparación (lavado, service, detalles)',
    usd: -preparation.usd,
    basis: preparation.partsIndex !== null ? 'mixto' : 'supuesto',
    note:
      `${usdText(preparation.baseUsd)} de base` +
      (preparation.partsIndex !== null
        ? `, por el índice de repuestos de este modelo (×${preparation.partsIndex.toLocaleString('es-UY')}).`
        : '; el modelo no tiene índice de repuestos medido.'),
  })
  if (damage.level === 'leve' || damage.level === 'grave') {
    steps.push({
      key: 'damage',
      label:
        damage.level === 'grave'
          ? 'Daño grave visto en las fotos'
          : 'Daños leves vistos en las fotos',
      usd: -damage.usd,
      basis: damage.adverts ? 'medido' : 'supuesto',
      note: damage.adverts
        ? `Los avisos que declaran ${damage.level === 'grave' ? 'un choque o siniestro' : 'arreglos pendientes'} piden ${pct(damage.share)} menos que los mismos autos limpios (${damage.adverts} medidos).`
        : 'Sin avisos suficientes que declaren algo así: un monto fijo por daño, escalado por los repuestos.',
    })
  }
  steps.push({
    key: 'offer',
    label: 'Lo que pagaría (punto medio)',
    usd: offer.mid,
    total: true,
    basis: null,
    note: `Rango ${usdText(offer.low)} a ${usdText(offer.high)}.`,
  })
  return steps
}

/**
 * Una frase con la distancia entre un precio y lo que pagaría una automotora. `aviso` es la ficha (lo
 * que pide el vendedor); `vendedor`, el tasador con un precio escrito; `mercado`, el tasador sin
 * precio, contra el valor de mercado.
 */
export function carDealerOfferSentence(
  offer: PublicCarDealerOffer,
  asking: number,
  who: 'aviso' | 'vendedor' | 'mercado' = 'aviso'
): string {
  const diff = Math.abs(asking - offer.mid)
  if (who === 'mercado') {
    const below = pct(diff / asking)
    return `Un auto como el tuyo se publica a unos ${usdText(asking)}; una automotora pagaría ${usdText(diff)} (${below}) menos: es lo que cuesta venderlo rápido, sin publicar ni negociar.`
  }
  if (offer.fit === 'debajo') {
    return who === 'vendedor'
      ? `Pedís ${usdText(asking)}, ${usdText(diff)} menos que lo que pagaría una automotora: podrías pedir más.`
      : `Pide ${usdText(asking)}, ${usdText(diff)} menos que lo que pagaría una automotora: una automotora lo compraría a ese precio.`
  }
  const share = pct(offer.gap)
  return who === 'vendedor'
    ? `Pedís ${usdText(asking)}, ${usdText(diff)} (${share}) más que lo que pagaría una automotora: es la diferencia entre venderlo vos y vendérselo a una.`
    : `Pide ${usdText(asking)}, ${usdText(diff)} (${share}) más que lo que pagaría una automotora.`
}
