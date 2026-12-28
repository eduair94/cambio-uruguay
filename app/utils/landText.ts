// How a land advert is written: its price, its surface and what our own reading adds to it. One wording
// for the card, the quick view, the map and the advert's page. PURE module, in Spanish: the rest of the
// languages come from the automatic translation, which reads these sentences from the source. That is why a
// name never goes inside one, two sentences are never joined, and every figure is a `formatNumber(…)`:
// it is how scripts/i18n/lib/interface-text.mjs knows a hole in a sentence is a number.
import {
  LAND_FEATURES,
  LAND_KINDS,
  LAND_SEA,
  landCategory,
  type LandCard,
  type LandComparison,
  type LandCondition,
  type LandFlood,
  type LandKind,
  type LandPoint,
  type LandPrice,
  type LandReason,
  type LandSoilCategory,
  type LandZoneMarker,
} from './land'
import { propertyCardPlace, type PropertyCardMark } from './propertyCard'

export const LAND_HECTARE = 10_000

/** «1.234», «12,5»: no more decimals than the figure has. */
const formatNumber = (value: number, digits = 0): string =>
  value.toLocaleString('es-UY', { maximumFractionDigits: digits })
export const landNumber = formatNumber
export const landUsd = (value: number, digits = 0): string => `US$ ${formatNumber(value, digits)}`

export const landKindLabel = (kind: LandKind): string =>
  LAND_KINDS.find(({ id }) => id === kind)!.label

/** «300 m²», «3,5 ha». */
export function landSurface(m2: number): string {
  if (m2 < LAND_HECTARE) return `${formatNumber(m2)} m²`
  const hectares = m2 / LAND_HECTARE
  return `${formatNumber(hectares, hectares < 100 ? 1 : 0)} ha`
}

/** A lot is compared by its square metre; a farm and a field, by the hectare. */
export function landUnitPrice(usdM2: number, kind: LandKind): string {
  if (kind !== 'terreno') return `US$ ${formatNumber(usdM2 * LAND_HECTARE)} por hectárea`
  return `US$ ${formatNumber(usdM2, usdM2 < 10 ? 1 : 0)} por m²`
}

/** The whole land's price, and what the advert wrote when it is another figure. */
export function landPriceText(price: LandPrice): { main: string; note: string } {
  const dollars = (value: number) =>
    price.from ? `Desde US$ ${formatNumber(value)}` : `US$ ${formatNumber(value)}`
  const pesos = (value: number) =>
    price.from ? `Desde $ ${formatNumber(value)}` : `$ ${formatNumber(value)}`
  if (price.basis === 'per_hectare')
    return {
      main: dollars(price.usd),
      note:
        price.currency === 'USD'
          ? `El aviso pide US$ ${formatNumber(price.amount)} por hectárea`
          : `El aviso pide $ ${formatNumber(price.amount)} por hectárea`,
    }
  if (price.currency === 'UYU')
    return { main: pesos(price.amount), note: `Unos US$ ${formatNumber(price.usd)}` }
  return { main: dollars(price.amount), note: '' }
}

/** Under the price: what the advert wrote when it is another figure, and what each m² or hectare comes to. */
export function landPriceNotes(card: Pick<LandCard, 'price' | 'usdM2' | 'kind'>): {
  note: string
  unit: string
} {
  const { note } = landPriceText(card.price)
  // «El aviso pide US$ 5.000 por hectárea» already is the unit price of a farm.
  const said =
    card.price.basis === 'per_hectare' && card.price.currency === 'USD' && card.kind !== 'terreno'
  return { note, unit: card.usdM2 === null || said ? '' : landUnitPrice(card.usdM2, card.kind) }
}

/** «US$ 45k», «US$ 1,2M»: what fits on a pin. The whole figure is in its name and in its panel. */
export function landPinLabel(usd: number, from = false): string {
  const prefix = from ? '+' : ''
  if (usd < 1_000) return `${prefix}US$ ${formatNumber(usd)}`
  // 999.500 would round to «1.000k»: from there it is written in millions.
  if (usd < 999_500) return `${prefix}US$ ${formatNumber(usd / 1_000)}k`
  return `${prefix}US$ ${formatNumber(usd / 1_000_000, 2)}M`
}

/** The price of a pin, whole: «Desde» when it is the cheapest of several. */
export const landPointPrice = (point: Pick<LandPoint, 'usd' | 'from'>): string =>
  point.from ? `Desde US$ ${formatNumber(point.usd)}` : landUsd(point.usd)

export const LAND_DEAL_ICON = 'mdi-tag-arrow-down-outline'
/** The pin of an advert in `LocationsMap`: its price written on it, and a tag when it is an opportunity. */
export function landPin(point: LandPoint) {
  return {
    id: point.key,
    origin: 'terrenos',
    label: landPinLabel(point.usd, point.from),
    name: [
      landPointPrice(point),
      landKindLabel(point.kind),
      point.m2 !== null && landSurface(point.m2),
      point.place,
    ]
      .filter(Boolean)
      .join(' · '),
    ...(point.level && { icon: LAND_DEAL_ICON, iconLabel: 'Oportunidad' }),
    dept: '',
    locality: point.place,
    address: '',
    phone: '',
    hours: '',
    lat: point.lat,
    lng: point.lng,
    mapUrl: '',
    source: 'terrenos',
  }
}
/** «Punta del Diablo: 43 · US$ 45 por m²»: the adverts of a place that publish no point. */
export const landZonePin = (zone: LandZoneMarker) => ({
  id: zone.key,
  lat: zone.lat,
  lng: zone.lng,
  count: zone.count,
  label: [
    `${zone.place}: ${formatNumber(zone.count)}`,
    zone.medianUsdM2 !== null && landUnitPrice(zone.medianUsdM2, 'terreno'),
  ]
    .filter(Boolean)
    .join(' · '),
})

/** How many adverts of a search the map shows where they are, and what happens with the rest. */
export function landMapSummary(total: number, located: number, unplaced: number): string {
  const grouped = total - located - unplaced
  if (!total) return 'Ningún aviso cumple todos los filtros.'
  if (total === 1) {
    if (located) return 'El único aviso está en el mapa.'
    return grouped
      ? 'El único aviso no publica su punto: está en el grupo de su lugar.'
      : 'No pudimos ubicar el único aviso.'
  }
  if (located === total) return `Los ${formatNumber(total)} avisos están en el mapa.`
  // Whole sentences, with nothing but figures inside: that is how the machine translation finds them.
  if (!grouped)
    return `De ${formatNumber(total)} avisos, ${formatNumber(located)} con su punto en el mapa y ${formatNumber(unplaced)} sin ubicar.`
  return unplaced
    ? `De ${formatNumber(total)} avisos, ${formatNumber(located)} con su punto en el mapa, ${formatNumber(grouped)} en el grupo de su lugar y ${formatNumber(unplaced)} sin ubicar.`
    : `De ${formatNumber(total)} avisos, ${formatNumber(located)} con su punto en el mapa y ${formatNumber(grouped)} en el grupo de su lugar.`
}

/** The place and the one around it, or the department when nothing contains it. */
export const landPlace = (card: Pick<LandCard, 'place' | 'within' | 'department'>): string =>
  propertyCardPlace(card.place, card.within || card.department)
/** The same with its department, for a text that stands alone. */
export const landFullPlace = (card: Pick<LandCard, 'place' | 'within' | 'department'>): string =>
  [...new Set([card.place, card.within, card.department].filter(Boolean))].join(', ')

/** «Terreno · 300 m² · 12 m de frente». */
export function landFactsLine(card: LandCard): string {
  const { frontM, depthM } = card.facts
  return [
    landKindLabel(card.kind),
    card.area ? landSurface(card.area.m2) : 'Superficie sin aclarar',
    frontM && depthM
      ? `${formatNumber(frontM, 1)} × ${formatNumber(depthM, 1)} m`
      : frontM && `${formatNumber(frontM, 1)} m de frente`,
  ]
    .filter(Boolean)
    .join(' · ')
}

export const landSeaText = (card: Pick<LandCard, 'facts'>): string =>
  LAND_SEA.find(({ bands }) => (bands as readonly unknown[]).at(-1) === card.facts.sea)?.label ?? ''

/** What the advert says the land has, one label each, in the order of the filters. */
export const landFeatureLabels = (card: LandCard): string[] => [
  ...(landSeaText(card) ? [landSeaText(card)] : []),
  ...LAND_FEATURES.filter(({ has }) => has(card)).map(({ label }) => label),
]

/** What each one means. The note is read alone in the quick view: it says it all. */
export const LAND_CONDITION_TEXT: Record<LandCondition, { text: string; note: string }> = {
  possession: {
    text: 'Vende la posesión',
    note: 'El aviso habla de derechos posesorios: no es lo mismo que comprar con título.',
  },
  rights: {
    text: 'Vende derechos',
    note: 'El aviso vende derechos o una parte del padrón, no el terreno entero con su título.',
  },
  floodable: {
    text: 'El aviso dice que se inunda',
    note: 'Quien lo vende escribe que se inunda. Preguntá hasta dónde llegó el agua.',
  },
  presale: {
    text: 'En preventa',
    note: 'El fraccionamiento todavía no está terminado: pedí el permiso de la intendencia y la fecha de entrega por escrito.',
  },
}

export const LAND_FLOOD_TEXT: Record<LandFlood, { text: string; note: string }> = {
  alta: {
    text: 'Zona inundable',
    note: 'El mapa de DINAGUA marca riesgo alto de inundación en el punto que publica el aviso.',
  },
  media: {
    text: 'Zona inundable',
    note: 'El mapa de DINAGUA marca riesgo medio de inundación en el punto que publica el aviso.',
  },
  baja: {
    text: 'Se inunda rara vez',
    note: 'El mapa de DINAGUA marca riesgo bajo de inundación en el punto que publica el aviso.',
  },
  costera: {
    text: 'Inundación costera',
    note: 'El mapa de DINAGUA marca que el mar puede llegar al punto que publica el aviso.',
  },
}

/** What the flood map says, and of what: the point of the advert or the middle of the zone it draws. */
export function landFloodNote({ soil, geo }: Pick<LandCard, 'soil' | 'geo'>): string {
  if (!soil?.flood) return ''
  return geo?.around
    ? 'El aviso marca una zona y no el punto exacto. El mapa de DINAGUA marca riesgo de inundación en el centro de esa zona.'
    : LAND_FLOOD_TEXT[soil.flood].note
}

/** What obliges to look twice at the price. Never hidden. */
export function landWarnings(card: LandCard): PropertyCardMark[] {
  const warn = (id: string, text: string, note: string): PropertyCardMark => ({
    id,
    text,
    note,
    tone: 'warn',
  })
  return [
    ...card.conditions.map(id =>
      warn(id, LAND_CONDITION_TEXT[id].text, LAND_CONDITION_TEXT[id].note)
    ),
    ...(card.soil?.flood
      ? [warn('flood', LAND_FLOOD_TEXT[card.soil.flood].text, landFloodNote(card))]
      : []),
    ...(card.area?.check === 'conflict'
      ? [
          warn(
            'area',
            'Superficie en duda',
            'El texto del aviso nombra otra superficie: no la comparamos con los demás.'
          ),
        ]
      : []),
    ...(card.titlePlace
      ? [
          warn(
            'place',
            'El título nombra otro lugar',
            'El título nombra un lugar y el aviso está publicado en otro: confirmá dónde queda.'
          ),
        ]
      : []),
    ...(card.building
      ? [
          {
            id: 'building',
            text: 'Con algo construido',
            note: 'El precio incluye lo que hay construido, y los parecidos con que lo comparamos son terrenos vacíos.',
          },
        ]
      : []),
  ]
}

/** Above this the similar adverts disagree so much that a percentage would say nothing. */
export const LAND_SPREAD_SHOWN = 0.8
/** Asking less than this usually has a reason the advert does not give (`gapMax` of the job). */
export const LAND_GAP_ODD = 55
/** More than twice the similar ones: it is selling something else, not a dearer land. */
const LAND_GAP_ABOVE = -100

/** The comparison a list may say in one line; `null` when the figure would mislead without its page. */
export function landShownComparison(card: Pick<LandCard, 'compare'>): LandComparison | null {
  const { compare } = card
  if (!compare || compare.spread > LAND_SPREAD_SHOWN) return null
  return compare.gapPct <= LAND_GAP_ODD && compare.gapPct >= LAND_GAP_ABOVE ? compare : null
}

/** «Pide 32 % menos que 14 parecidos». */
export function landGapText(compare: Pick<LandComparison, 'gapPct' | 'n'>): string {
  const gap = Math.abs(compare.gapPct)
  if (gap < 5) return `Pide lo mismo que ${formatNumber(compare.n)} parecidos`
  return compare.gapPct > 0
    ? `Pide ${formatNumber(gap)} % menos que ${formatNumber(compare.n)} parecidos`
    : `Pide ${formatNumber(gap)} % más que ${formatNumber(compare.n)} parecidos`
}
/** The same in a list: empty when there is nothing solid enough to compare it with. */
export function landCompareLine(card: Pick<LandCard, 'compare'>): string {
  const compare = landShownComparison(card)
  return compare ? landGapText(compare) : ''
}

export const LAND_REASON_TEXT: Record<LandReason, { text: string; icon: string; note: string }> = {
  price: {
    text: 'Pide menos que los parecidos',
    icon: 'mdi-tag-outline',
    note: 'Contra terrenos de tamaño parecido de otros anunciantes de la zona. Son precios pedidos, no una tasación.',
  },
  rent: {
    text: 'Da para construir y alquilar',
    icon: 'mdi-home-plus-outline',
    note: 'Entre lo que pide el terreno y lo que piden por una casa terminada de la zona queda margen para la obra, y ahí se alquila.',
  },
  growth: {
    text: 'La zona creció',
    icon: 'mdi-home-group',
    note: 'Entre 2011 y 2023 el lugar sumó al menos 25 % de viviendas, o al menos 25 % de sus m² de vivienda son de 2015 en adelante. No dice qué va a pasar con el precio.',
  },
}

/** Why it is an opportunity, with its own figure when the reason has one. */
export function landReasonMarks(card: LandCard): PropertyCardMark[] {
  return (card.opportunity?.reasons ?? []).map(reason => {
    const { text, icon, note } = LAND_REASON_TEXT[reason]
    return {
      id: reason,
      text: (reason === 'price' && landCompareLine(card)) || text,
      icon,
      note,
      tone: 'good',
      testid: `land-reason-${reason}`,
    }
  })
}

/** The marks of a card: why it stands out, a price cut, and what to look at twice. */
export function landCardMarks(card: LandCard): PropertyCardMark[] {
  return [
    ...landReasonMarks(card),
    ...(card.cut
      ? [
          {
            id: 'cut',
            text: `Bajó ${formatNumber(Math.abs(card.cut.pct))} %`,
            icon: 'mdi-arrow-down',
            tone: 'good' as const,
            note: `Antes pedía US$ ${formatNumber(card.cut.fromUsd)}.`,
          },
        ]
      : []),
    ...landWarnings(card),
  ]
}

const LAND_SOIL_TEXT: Record<LandSoilCategory, { official: string; advert: string }> = {
  urbano: {
    official: 'Urbano, según el plan de la intendencia',
    advert: 'Urbano, según el aviso',
  },
  suburbano: {
    official: 'Suburbano, según el plan de la intendencia',
    advert: 'Suburbano, según el aviso',
  },
  rural: {
    official: 'Rural, según el plan de la intendencia',
    advert: 'Rural, según el aviso',
  },
}
/** Its category, and who says it. */
export function landSoilText(card: Pick<LandCard, 'soil' | 'facts'>): string {
  const category = landCategory(card)
  return category ? LAND_SOIL_TEXT[category.value][category.official ? 'official' : 'advert'] : ''
}
