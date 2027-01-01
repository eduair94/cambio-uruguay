// Content and rules of `/comparar-autos-electricos-uruguay`. PURE module: no Vue or Nuxt, relative
// imports only.
//
// The used-car comparator needs a dozen adverts per model, and these are sold new: none of them has
// enough. So the technical data is a catalogue written by hand from the importers' sheets and from one
// outlet's road tests. Live: the price (the 0 km adverts of `carnewcatalog`), the units sold and
// whether an importer changed its page since the catalogue was checked (job currency-autos-electricos).
//
// Two traps of this subject, both kept visible on the page:
//   * Advertised ranges mix cycles (GWM's 435 km is WLTP, BYD's 480 km is NEDC). `nedcKm` is always
//     NEDC, and what decides is the range Autoblog Uruguay MEASURED in all four, with the same method.
//   * It measured one version of each. Another version with a different battery gets the same
//     consumption over its own battery, and is always shown as an estimate («≈»).

import type { ContentPageMeta } from './contentPage'
import type { CompareCell, CompareColumn, CompareRow } from './compareTable'
import { bestCompareIndexes } from './compareTable'
import { formatCarUsd } from './cars'
import { formatCarUyu } from './carOwnership'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'
import { calculatePatente, patenteValueFromUsd } from './patenteCalculator'

/** Day every figure below was read from its source. */
export const ELECTRIC_CAR_COMPARE_VERIFIED_AT = '2026-12-27'

export const ELECTRIC_CAR_COMPARE_PATH = '/comparar-autos-electricos-uruguay'
export const EV_COMPARE_MAX = 3

export interface EvVersion {
  readonly id: string
  readonly name: string
  /** The importer's price on the verification day: what is shown while there are no adverts to read. */
  readonly listUsd: number
  /** How an advert names this version, over its title and trim. */
  readonly match: RegExp
  readonly batteryKwh: number
  readonly nedcKm: number
  readonly dcKw: number
  readonly dcTime: string
  readonly airbags: number
  /** Automatic emergency braking, blind spot and adaptive cruise: the three or none. */
  readonly aids: boolean
  readonly powerCv: number
  readonly zeroTo100: number
  readonly spareWheel: boolean
}

/** A strength or a weakness; with `versions`, only of those. */
export interface EvPoint {
  readonly text: string
  readonly versions?: readonly string[]
}

export interface EvModel {
  /** `marketSlug` of the car directory. */
  readonly slug: string
  readonly brandSlug: string
  readonly brand: string
  readonly name: string
  readonly importer: string
  /** Day somebody last read this car's sheet: it turns off the notice that its page changed. */
  readonly verifiedAt: string
  /** Year it started to be sold in Uruguay. */
  readonly since: number
  readonly versions: readonly EvVersion[]
  readonly defaultVersion: string
  /** Autoblog Uruguay's road test: kilometres with a full battery, by use. */
  readonly tested: {
    readonly version: string
    readonly batteryKwh: number
    readonly year: number
    readonly city: number
    readonly road: number
    readonly mixed: number
    readonly noiseDb: number
  }
  readonly acKw: number
  readonly bootLitres: number
  /** Adults that travel at ease, by the same test. */
  readonly adults: 4 | 5
  readonly lengthMm: number
  readonly androidAuto: 'yes' | 'check'
  /** Remote app: `false` is what owners say, no importer states it. */
  readonly app: boolean | null
  readonly warrantyYears: number
  readonly warrantyKm: number
  readonly batteryWarranty: string
  /** Five stars in the four; a whole phrase, so the translation job reads it. */
  readonly euroNcap: string
  readonly forYou: string
  readonly pros: readonly EvPoint[]
  readonly cons: readonly EvPoint[]
}

export const EV_MODELS: readonly EvModel[] = [
  {
    slug: 'byd-yuan-plus',
    brandSlug: 'byd',
    brand: 'BYD',
    name: 'Yuan Plus',
    importer: 'Sadar',
    verifiedAt: '2026-12-27',
    since: 2022,
    versions: [
      {
        id: 'gl',
        name: 'GL',
        listUsd: 30_990,
        match: /\bgl\b|\b410\b|\b49[.,]9/i,
        batteryKwh: 49.92,
        nedcKm: 410,
        dcKw: 80,
        dcTime: '30 a 80 % en 30 minutos',
        airbags: 4,
        aids: false,
        powerCv: 204,
        zeroTo100: 7.3,
        spareWheel: true,
      },
      {
        id: 'luxury',
        name: 'Luxury',
        listUsd: 31_990,
        match: /\blux|\bgs\b|\b480\b|\b60[.,]4/i,
        batteryKwh: 60.48,
        nedcKm: 480,
        dcKw: 80,
        dcTime: '30 a 80 % en 30 minutos',
        airbags: 6,
        aids: true,
        powerCv: 204,
        zeroTo100: 7.3,
        spareWheel: true,
      },
    ],
    defaultVersion: 'luxury',
    tested: {
      version: 'luxury',
      batteryKwh: 60.48,
      year: 2022,
      city: 420,
      road: 357,
      mixed: 391,
      noiseDb: 62,
    },
    acKw: 7,
    bootLitres: 440,
    adults: 5,
    lengthMm: 4455,
    androidAuto: 'yes',
    app: true,
    warrantyYears: 5,
    warrantyKm: 150_000,
    batteryWarranty: '8 años o 150.000 km',
    euroNcap: 'Ensayo de 2022',
    forYou: 'Querés una marca con más años acá y ver el auto desde el celular.',
    pros: [
      { text: 'BYD es la marca que más vende en Uruguay, y este modelo está acá desde 2022.' },
      { text: 'Tiene app: ves la carga y prendés el aire desde el celular.' },
      { text: 'Android Auto y CarPlay sin cable: Waze funciona sin tocar nada.' },
      { text: 'El más silencioso de los cuatro a 100 km/h.' },
      { text: 'Buen baúl: 440 litros.' },
    ],
    cons: [
      { text: 'La carga rápida más lenta: hasta 80 kW. Los otros llegan a 100 o más.' },
      {
        text: 'La GL trae 4 airbags, no frena sola ante un choque y no avisa del punto ciego.',
        versions: ['gl'],
      },
      { text: 'Es el diseño más viejo, y en Europa ya presentaron el que lo renueva.' },
      { text: 'El tablero es chico, de 5 pulgadas.' },
    ],
  },
  {
    slug: 'gac-aion-v',
    brandSlug: 'gac',
    brand: 'GAC',
    name: 'Aion V',
    importer: 'Lestido (Piornedo SAS)',
    verifiedAt: '2026-12-27',
    since: 2025,
    versions: [
      {
        id: 'plus',
        name: 'Plus',
        listUsd: 28_990,
        match: /\bplus\b|\b64[.,]5|\b500\b/i,
        batteryKwh: 64.5,
        nedcKm: 505,
        dcKw: 150,
        dcTime: '10 a 80 % en 24 minutos',
        airbags: 7,
        aids: true,
        powerCv: 181,
        zeroTo100: 7.9,
        spareWheel: true,
      },
      {
        id: 'max',
        name: 'Max',
        listUsd: 31_990,
        match: /\bmax(?:\b|\d)|\b7[56](?:[.,]\d+)?\s?kwh|\b600\b/i,
        batteryKwh: 75.26,
        nedcKm: 602,
        dcKw: 180,
        dcTime: '10 a 80 % en 24 minutos',
        airbags: 7,
        aids: true,
        powerCv: 204,
        zeroTo100: 7.9,
        spareWheel: true,
      },
    ],
    defaultVersion: 'plus',
    tested: {
      version: 'max',
      batteryKwh: 75.26,
      year: 2025,
      city: 560,
      road: 482,
      mixed: 518,
      noiseDb: 65,
    },
    acKw: 6.6,
    bootLitres: 427,
    adults: 5,
    lengthMm: 4605,
    androidAuto: 'check',
    app: null,
    warrantyYears: 8,
    warrantyKm: 160_000,
    batteryWarranty: '8 años o 160.000 km',
    euroNcap: 'Ensayo de 2025',
    forYou: 'Viajás seguido y no querés estar pendiente de la carga.',
    pros: [
      { text: 'El que llega más lejos con una carga, en las dos versiones.' },
      { text: 'Carga rápida: de 10 a 80 % en 24 minutos.' },
      { text: 'Frena solo, avisa del punto ciego y trae 7 airbags desde la versión más barata.' },
      { text: 'La garantía más larga: 8 años o 160.000 km.' },
      { text: 'Viajan cómodos cinco adultos.' },
    ],
    cons: [
      {
        text: 'El Android Auto está en duda: la ficha oficial lo nombra, pero la unidad que probó Autoblog no lo tenía. Probalo con tu celular.',
      },
      { text: 'Casi todo se maneja desde la pantalla, con íconos chicos.' },
      { text: 'Según dueños, el sistema se actualiza sólo en el taller oficial.' },
      { text: 'En la prueba, el asistente de voz sólo entendía inglés.' },
    ],
  },
  {
    slug: 'gwm-5',
    brandSlug: 'gwm',
    brand: 'GWM',
    name: 'ORA 5',
    importer: 'Santa Rosa',
    verifiedAt: '2026-12-27',
    since: 2026,
    versions: [
      {
        id: 'middle',
        name: 'Middle',
        listUsd: 24_990,
        match: /\bmiddle\b/i,
        batteryKwh: 58.3,
        nedcKm: 520,
        dcKw: 120,
        dcTime: '30 a 80 % en 20 minutos',
        airbags: 6,
        aids: false,
        powerCv: 204,
        zeroTo100: 7.7,
        spareWheel: true,
      },
      {
        id: 'high',
        name: 'High',
        listUsd: 27_490,
        match: /\bhigh\b/i,
        batteryKwh: 58.3,
        nedcKm: 520,
        dcKw: 120,
        dcTime: '30 a 80 % en 20 minutos',
        airbags: 6,
        aids: true,
        powerCv: 204,
        zeroTo100: 7.7,
        spareWheel: true,
      },
    ],
    defaultVersion: 'high',
    tested: {
      version: 'high',
      batteryKwh: 58.3,
      year: 2026,
      city: 413,
      road: 339,
      mixed: 371,
      noiseDb: 65,
    },
    acKw: 6.6,
    bootLitres: 362,
    adults: 4,
    lengthMm: 4471,
    androidAuto: 'yes',
    app: false,
    warrantyYears: 6,
    warrantyKm: 150_000,
    batteryWarranty: '8 años o 150.000 km',
    euroNcap: 'Ensayo de 2026',
    forYou: 'Querés gastar menos y andás sobre todo en la ciudad.',
    pros: [
      { text: 'De los más baratos, también en su versión completa.' },
      { text: 'Android Auto y CarPlay sin cable: Waze funciona sin tocar nada.' },
      { text: 'Buenos materiales y botones de verdad para lo que más se usa.' },
      { text: 'Andar cómodo, según la prueba y sus dueños.' },
      {
        text: 'La High frena sola, avisa del punto ciego y sigue la velocidad del auto de adelante.',
        versions: ['high'],
      },
    ],
    cons: [
      { text: 'No tiene app para el celular, según sus dueños.' },
      { text: 'El más justo de espacio: baúl de 362 litros y lugar cómodo para cuatro adultos.' },
      { text: 'Los neumáticos de fábrica agarran poco, según la prueba.' },
      {
        text: 'La Middle no frena sola ante un choque ni avisa del punto ciego.',
        versions: ['middle'],
      },
      { text: 'Llegó en 2026: todavía no se sabe cuánto vale al revenderlo.' },
    ],
  },
  {
    slug: 'geely-ex5',
    brandSlug: 'geely',
    brand: 'Geely',
    name: 'EX5',
    importer: 'Grupo Fiancar',
    verifiedAt: '2026-12-27',
    since: 2025,
    versions: [
      {
        id: 'urban',
        name: 'Urban',
        listUsd: 27_990,
        match: /\burban\b|\b49[.,]5/i,
        batteryKwh: 49.52,
        nedcKm: 410,
        dcKw: 100,
        dcTime: '30 a 80 % en 20 minutos',
        airbags: 6,
        aids: false,
        powerCv: 214,
        zeroTo100: 6.9,
        spareWheel: false,
      },
      {
        id: 'pro',
        name: 'Pro',
        listUsd: 30_990,
        match: /\bpro\b/i,
        batteryKwh: 60.22,
        nedcKm: 495,
        dcKw: 110,
        dcTime: '30 a 80 % en 20 minutos',
        airbags: 6,
        aids: false,
        powerCv: 214,
        zeroTo100: 6.9,
        spareWheel: true,
      },
      {
        id: 'max',
        name: 'Max',
        listUsd: 34_990,
        match: /\bmax\b/i,
        batteryKwh: 60.22,
        nedcKm: 490,
        dcKw: 110,
        dcTime: '30 a 80 % en 20 minutos',
        airbags: 6,
        aids: true,
        powerCv: 214,
        zeroTo100: 7.1,
        spareWheel: true,
      },
    ],
    defaultVersion: 'pro',
    tested: {
      version: 'max',
      batteryKwh: 60.22,
      year: 2025,
      city: 459,
      road: 358,
      mixed: 404,
      noiseDb: 63,
    },
    acKw: 11,
    bootLitres: 461,
    adults: 5,
    lengthMm: 4615,
    androidAuto: 'check',
    app: null,
    warrantyYears: 5,
    warrantyKm: 150_000,
    batteryWarranty: '8 años o 150.000 km',
    euroNcap: 'Ensayo de 2025',
    forYou: 'Priorizás el espacio y querés elegir entre muchos vendedores.',
    pros: [
      { text: 'El baúl más grande: 461 litros.' },
      { text: 'El más potente de los cuatro.' },
      { text: 'Acepta 11 kW en un cargador de pared trifásico; los otros, 7 o menos.' },
      { text: 'Es el que más se ofrece 0 km: hay con quién negociar.' },
    ],
    cons: [
      {
        text: 'No frena solo ante un choque ni avisa del punto ciego: eso viene en la Max.',
        versions: ['urban', 'pro'],
      },
      { text: 'La Max es la versión más cara de los cuatro modelos.', versions: ['max'] },
      { text: 'La Urban no trae rueda de auxilio.', versions: ['urban'] },
      {
        text: 'El Android Auto está en duda: la ficha oficial lo nombra, pero la unidad que probó Autoblog en 2025 no lo tenía. Probalo con tu celular.',
      },
      { text: 'A algunos dueños la suspensión les resulta blanda.' },
    ],
  },
]

export const EV_DEFAULT_SLUGS: readonly string[] = ['byd-yuan-plus', 'gac-aion-v', 'gwm-5']

// -- Live prices ---------------------------------------------------------------------------------

export interface EvOffer {
  photo: string | null
  adverts: number
  /** Asking price of each version, when two adverts or more name it. */
  versions: Record<string, { usd: number; adverts: number }>
}
export interface EvOffers {
  /** Day the adverts were read, or null without a catalogue. */
  readAt: string | null
  models: Record<string, EvOffer>
}

/** Units sold in one month, by model. The ranking has ten rows. */
export interface EvSales {
  /** «2026-11» */
  month: string
  /** Units of the last row: a model that is not there sold that or less. */
  floor: number
  /** null = not in the ranking; a missing model could not be told apart. */
  units: Record<string, number | null>
  /** Models whose figure also counts a hybrid with the same name. */
  mixed: string[]
}

export interface EvSheetRead {
  /** First and last day the importer's page was read saying the same. */
  since: string
  readAt: string
  changedAt: string | null
}

export interface EvWatch {
  sales: EvSales | null
  sheets: Record<string, EvSheetRead>
}

/** What `/api/cars/electricos-0km` answers. */
export type EvLive = EvOffers & EvWatch

export interface EvAdvertRow {
  marketSlug: string
  title: string
  trim: string | null
  priceUsd: number
  source: string
  picture: string | null
  fuel?: string | null
}

/** The month in which the catalogue was written: what the page says without the daily reading. */
export const EV_SALES: EvSales = {
  month: '2026-11',
  floor: 138,
  units: { 'byd-yuan-plus': 220, 'gac-aion-v': 195, 'gwm-5': 198, 'geely-ex5': 153 },
  mixed: ['geely-ex5'],
}

type Fields = Record<string, unknown>
const fields = (value: unknown): Fields =>
  value && typeof value === 'object' ? (value as Fields) : {}
const isIso = (value: unknown): value is string =>
  typeof value === 'string' && Number.isFinite(Date.parse(value))

/** The document of currency-autos-electricos, field by field: the text it compares stays in the database. */
export function evWatch(meta: unknown): EvWatch {
  const { sales, sheets } = fields(meta)
  const { month, floor, units, mixed } = fields(sales)
  const known = EV_MODELS.map(model => model.slug)
  return {
    sales:
      typeof month === 'string' && /^20\d\d-(?:0[1-9]|1[0-2])$/.test(month) && Number(floor) > 0
        ? {
            month,
            floor: Number(floor),
            units: Object.fromEntries(
              known
                .map(slug => [slug, fields(units)[slug]] as const)
                .filter((entry): entry is [string, number | null] =>
                  entry[1] === null ? true : Number(entry[1]) > 0
                )
            ),
            mixed: known.filter(slug => Array.isArray(mixed) && mixed.includes(slug)),
          }
        : null,
    sheets: Object.fromEntries(
      known.flatMap(slug => {
        const { since, readAt, changedAt } = fields(fields(sheets)[slug])
        return isIso(since) && isIso(readAt)
          ? [[slug, { since, readAt, changedAt: isIso(changedAt) ? changedAt : null }]]
          : []
      })
    ),
  }
}

/** Geely sells a plug-in hybrid EX5 (EM-i) under the same model. */
const isElectric = (row: EvAdvertRow): boolean =>
  (row.fuel ?? 'electrico') === 'electrico' && !/\bem-?i\b|h[ií]brid/i.test(row.title)

/** One advert alone can be a typing error or a deposit. */
const MIN_ADVERTS = 2
/** The importer's own photo is the car alone; a dealer's comes next, a portal's last. */
const PHOTO_ORDER = ['marca', 'concesionaria', 'mercadolibre']

/** The upper-middle value would invent a price between two: this one is always somebody's price. */
const middle = (values: readonly number[]): number =>
  [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) / 2)]!

/** What the adverts say today of each model of the catalogue. */
export function evOffers(rows: readonly EvAdvertRow[], readAt: string | null): EvOffers {
  const models: Record<string, EvOffer> = {}
  for (const model of EV_MODELS) {
    const own = rows.filter(
      row => row.marketSlug === model.slug && row.priceUsd > 0 && isElectric(row)
    )
    if (!own.length) continue
    const versions: EvOffer['versions'] = {}
    for (const version of model.versions) {
      const prices = own
        .filter(row => evAdvertVersion(model, row)?.id === version.id)
        .map(row => row.priceUsd)
      if (prices.length >= MIN_ADVERTS)
        versions[version.id] = { usd: middle(prices), adverts: prices.length }
    }
    const photo = PHOTO_ORDER.flatMap(source =>
      own.filter(row => row.source === source && row.picture && !/\.svg$/i.test(row.picture))
    )[0]
    models[model.slug] = { photo: photo?.picture ?? null, adverts: own.length, versions }
  }
  return { readAt, models }
}

/** The version an advert names; null when it names none, or more than one. */
export function evAdvertVersion(
  model: EvModel,
  row: Pick<EvAdvertRow, 'title' | 'trim'>
): EvVersion | null {
  // «Yuan Plus» is the model's own name: without it, a «Plus» in the text is a version.
  const text = `${row.title} ${row.trim ?? ''}`
  const named = model.versions.filter(version => version.match.test(text))
  return named.length === 1 ? named[0]! : null
}

// -- What is being compared ------------------------------------------------------------------------

export interface EvPick {
  slug: string
  version: string
}

export interface EvColumn {
  model: EvModel
  version: EvVersion
  /** «ORA 5 High» */
  name: string
  priceUsd: number
  /** Adverts behind the price; null = the importer's price of the verification day. */
  priceAdverts: number | null
  patenteUyu: number
  range: EvRange
  photo: string | null
}

export interface EvRange {
  city: number
  road: number
  mixed: number
  /** Another version of the model was tested, with another battery. */
  estimated: boolean
}

const defaultPick = (model: EvModel): EvPick => ({
  slug: model.slug,
  version: model.defaultVersion,
})
export const evModel = (slug: string): EvModel | undefined =>
  EV_MODELS.find(model => model.slug === slug)

export const EV_DEFAULT_PICKS: readonly EvPick[] = EV_DEFAULT_SLUGS.map(slug =>
  defaultPick(evModel(slug)!)
)

/** `byd-yuan-plus.luxury,gwm-5.high`: unknown models are dropped, an unknown version is the usual one. */
export function parseEvPicks(value: unknown): EvPick[] {
  const picks: EvPick[] = []
  for (const token of String(value ?? '').split(',')) {
    const [slug = '', version = ''] = token.trim().split('.')
    const model = evModel(slug)
    if (!model || picks.some(pick => pick.slug === slug) || picks.length >= EV_COMPARE_MAX) continue
    const known = model.versions.some(item => item.id === version)
    picks.push(known ? { slug, version } : defaultPick(model))
  }
  return picks.length > 1 ? picks : EV_DEFAULT_PICKS.map(pick => ({ ...pick }))
}

export const evPicksParam = (picks: readonly EvPick[]): string =>
  picks.map(pick => `${pick.slug}.${pick.version}`).join(',')

export function evRange(model: EvModel, version: EvVersion): EvRange {
  const { city, road, mixed, batteryKwh } = model.tested
  if (version.batteryKwh === batteryKwh) return { city, road, mixed, estimated: false }
  // To the ten: one more figure would claim a precision a scaled test does not have.
  const scaled = (km: number) => Math.round((km * version.batteryKwh) / batteryKwh / 10) * 10
  return { city: scaled(city), road: scaled(road), mixed: scaled(mixed), estimated: true }
}

/** The patente of the first year for one bought in 2027, before the discounts. */
export const evPatente = (priceUsd: number): number =>
  Math.round(
    calculatePatente({
      kind: 'electrico-0km',
      exercise: 2027,
      valueUyu: patenteValueFromUsd(priceUsd),
      modelYear: null,
    }).result?.annualUyu ?? 0
  )

export function evColumn(pick: EvPick, offers: EvOffers | null): EvColumn {
  const model = evModel(pick.slug)!
  const version = model.versions.find(item => item.id === pick.version) ?? model.versions[0]!
  const offer = offers?.models[model.slug]
  const live = offer?.versions[version.id]
  const priceUsd = live?.usd ?? version.listUsd
  return {
    model,
    version,
    name: `${model.name} ${version.name}`,
    priceUsd,
    priceAdverts: live?.adverts ?? null,
    patenteUyu: evPatente(priceUsd),
    range: evRange(model, version),
    photo: offer?.photo ?? null,
  }
}

/** The points of a model that hold for the version on screen. */
export const evPoints = (points: readonly EvPoint[], version: EvVersion): string[] =>
  points
    .filter(point => !point.versions || point.versions.includes(version.id))
    .map(point => point.text)

// -- What matters to the reader ----------------------------------------------------------------------

export interface EvPriority {
  readonly id: string
  readonly label: string
  /** «Gana en: …». Capitalised: the translation job skips lowercase words. */
  readonly inWords: string
  readonly prefer: 'min' | 'max'
  readonly value: (column: EvColumn) => number
}

export const EV_PRIORITIES: readonly EvPriority[] = [
  {
    id: 'precio',
    label: 'Pagar menos',
    inWords: 'Precio',
    prefer: 'min',
    value: column => column.priceUsd,
  },
  {
    id: 'ruta',
    label: 'Llegar más lejos en ruta',
    inWords: 'Autonomía en ruta',
    prefer: 'max',
    value: column => column.range.road,
  },
  {
    id: 'carga',
    label: 'Cargar rápido en viaje',
    inWords: 'Carga rápida',
    prefer: 'max',
    value: column => column.version.dcKw,
  },
  {
    id: 'baul',
    label: 'Baúl grande',
    inWords: 'Baúl',
    prefer: 'max',
    value: column => column.model.bootLitres,
  },
  {
    id: 'seguridad',
    label: 'Airbags y frenado automático',
    inWords: 'Airbags y ayudas al manejo',
    prefer: 'max',
    value: column => (column.version.aids ? 100 : 0) + column.version.airbags,
  },
  {
    id: 'garantia',
    label: 'Garantía larga',
    inWords: 'Garantía',
    prefer: 'max',
    value: column => column.model.warrantyYears,
  },
  {
    id: 'celular',
    label: 'App y celular en pantalla',
    inWords: 'App y celular',
    prefer: 'max',
    value: column => (column.model.androidAuto === 'yes' ? 1 : 0) + (column.model.app ? 1 : 0),
  },
  {
    id: 'trayectoria',
    label: 'Más años en Uruguay',
    inWords: 'Años en Uruguay',
    prefer: 'min',
    value: column => column.model.since,
  },
]
export const EV_DEFAULT_PRIORITIES: readonly string[] = ['precio', 'ruta']

/** In the order of the list, without repeats or unknown ones. */
export function parseEvPriorities(value: unknown): string[] {
  const asked = String(value ?? '').split(',')
  const known = EV_PRIORITIES.map(item => item.id).filter(id => asked.includes(id))
  return known.length ? known : [...EV_DEFAULT_PRIORITIES]
}

export interface EvAnswer {
  /** Who wins something of what matters, the one that wins most first. */
  winners: { index: number; wins: string[] }[]
  /**
   * The first ones win the same number of things: the very same ones (`same`: nothing chosen tells
   * them apart) or different ones (`split`: the reader has to say which weighs more).
   */
  tie: 'same' | 'split' | null
  /** What matters and does not tell them apart. */
  even: string[]
}

/** Counts, not a score: which of the chosen things each one wins. A shared best counts for both. */
export function evAnswer(columns: readonly EvColumn[], priorities: readonly string[]): EvAnswer {
  const wins = columns.map((): string[] => [])
  const even: string[] = []
  for (const priority of EV_PRIORITIES.filter(item => priorities.includes(item.id))) {
    const best = bestCompareIndexes(columns.map(priority.value), priority.prefer)
    if (!best.length) even.push(priority.inWords)
    for (const index of best) wins[index]!.push(priority.inWords)
  }
  const winners = wins
    .map((own, index) => ({ index, wins: own }))
    .filter(item => item.wins.length)
    .sort((a, b) => b.wins.length - a.wins.length || a.index - b.index)
  const leaders = winners.filter(item => item.wins.length === winners[0]!.wins.length)
  const sets = new Set(leaders.map(item => item.wins.join()))
  const tie = leaders.length < 2 ? null : sets.size > 1 ? 'split' : 'same'
  return { winners, tie, even }
}

// -- The bars ----------------------------------------------------------------------------------------

export interface EvBarGroup {
  id: string
  title: string
  note: string
  bars: { index: number; share: number; label: string; best: boolean }[]
}

const thousands = (value: number): string => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
const approx = (column: EvColumn): string => (column.range.estimated ? '≈ ' : '')
const NBSP = '\u00A0'

export function evBars(columns: readonly EvColumn[]): EvBarGroup[] {
  const group = (
    id: string,
    title: string,
    note: string,
    prefer: 'min' | 'max',
    value: (column: EvColumn) => number,
    label: (column: EvColumn) => string
  ): EvBarGroup => {
    const values = columns.map(value)
    const top = Math.max(...values)
    const best = bestCompareIndexes(values, prefer)
    return {
      id,
      title,
      note,
      bars: columns.map((column, index) => ({
        index,
        share: values[index]! / top,
        label: label(column),
        best: best.includes(index),
      })),
    }
  }
  return [
    group(
      'precio',
      'Precio 0 km',
      'Menos es mejor',
      'min',
      column => column.priceUsd,
      column => formatCarUsd(column.priceUsd)
    ),
    group(
      'ruta',
      'Kilómetros en ruta con una carga',
      'Medidos por Autoblog Uruguay en los cuatro modelos',
      'max',
      column => column.range.road,
      column => `${approx(column)}${column.range.road}${NBSP}km`
    ),
    group(
      'ciudad',
      'Kilómetros en ciudad con una carga',
      'La misma prueba',
      'max',
      column => column.range.city,
      column => `${approx(column)}${column.range.city}${NBSP}km`
    ),
    group(
      'carga',
      'Potencia de carga rápida',
      'Más es menos espera en un viaje',
      'max',
      column => column.version.dcKw,
      column => `${column.version.dcKw}${NBSP}kW`
    ),
    group(
      'baul',
      'Baúl',
      'Con los asientos de atrás puestos',
      'max',
      column => column.model.bootLitres,
      column => `${column.model.bootLitres}${NBSP}litros`
    ),
    group(
      'patente',
      'Patente del primer año',
      'Con la regla de 2027, sin descuentos',
      'min',
      column => column.patenteUyu,
      column => `≈ ${formatCarUyu(column.patenteUyu)}`
    ),
  ]
}

// -- The table ---------------------------------------------------------------------------------------

/** In a 90 px column the price breaks after «US$», never inside the figure. */
const tablePrice = (usd: number): string => formatCarUsd(usd).replace(NBSP, ' ')

export function evTableRows(columns: readonly EvColumn[], sales: EvSales = EV_SALES): CompareRow[] {
  const row = (
    group: string,
    key: string,
    label: string,
    cell: (column: EvColumn) => CompareCell,
    rank?: {
      prefer: 'min' | 'max'
      value: (column: EvColumn) => number | null
      bestLabel?: string
    },
    note?: string
  ): CompareRow => ({
    key,
    label,
    group,
    cells: columns.map(cell),
    best: rank ? bestCompareIndexes(columns.map(rank.value), rank.prefer) : [],
    bestLabel: rank?.bestLabel,
    note,
  })
  const yesNo = (value: boolean) => (value ? 'Sí' : 'No')
  const decimal = (value: number) => String(value).replace('.', ',')
  const range =
    (use: 'city' | 'road' | 'mixed') =>
    (column: EvColumn): CompareCell =>
      `${approx(column)}${column.range[use]}${NBSP}km`
  return [
    row('Precio y patente', 'precio', 'Precio 0 km', column => tablePrice(column.priceUsd), {
      prefer: 'min',
      value: column => column.priceUsd,
      bestLabel: 'Menor',
    }),
    row(
      'Precio y patente',
      'patente',
      'Patente del primer año (2027)',
      column => `≈ ${formatCarUyu(column.patenteUyu)}`,
      { prefer: 'min', value: column => column.patenteUyu, bestLabel: 'Menor' }
    ),
    row('Autonomía', 'bateria', 'Batería', column => `${decimal(column.version.batteryKwh)} kWh`, {
      prefer: 'max',
      value: column => column.version.batteryKwh,
      bestLabel: 'Mayor',
    }),
    row(
      'Autonomía',
      'nedc',
      'La que declara la marca',
      column => `${column.version.nedcKm} km`,
      { prefer: 'max', value: column => column.version.nedcKm, bestLabel: 'Mayor' },
      'Ciclo NEDC, el más optimista'
    ),
    row(
      'Autonomía',
      'ruta',
      'Medida en ruta',
      range('road'),
      { prefer: 'max', value: column => column.range.road, bestLabel: 'Mayor' },
      'Autoblog Uruguay'
    ),
    row(
      'Autonomía',
      'ciudad',
      'Medida en ciudad',
      range('city'),
      { prefer: 'max', value: column => column.range.city, bestLabel: 'Mayor' },
      'Autoblog Uruguay'
    ),
    row(
      'Carga',
      'dc',
      'Carga rápida',
      column => ({
        value: `${column.version.dcKw} kW`,
        note: column.version.dcTime,
      }),
      { prefer: 'max', value: column => column.version.dcKw }
    ),
    row('Carga', 'ac', 'Cargador de pared', column => `Hasta ${decimal(column.model.acKw)} kW`, {
      prefer: 'max',
      value: column => column.model.acKw,
    }),
    row('Tamaño y manejo', 'baul', 'Baúl', column => `${column.model.bootLitres} litros`, {
      prefer: 'max',
      value: column => column.model.bootLitres,
      bestLabel: 'Mayor',
    }),
    row('Tamaño y manejo', 'adultos', 'Adultos que viajan cómodos', column =>
      String(column.model.adults)
    ),
    row(
      'Tamaño y manejo',
      'largo',
      'Largo',
      column => `${decimal(Math.round(column.model.lengthMm / 10) / 100)} m`
    ),
    row('Tamaño y manejo', 'potencia', 'Potencia', column => `${column.version.powerCv} caballos`, {
      prefer: 'max',
      value: column => column.version.powerCv,
      bestLabel: 'Mayor',
    }),
    row(
      'Tamaño y manejo',
      'aceleracion',
      'De 0 a 100 km/h',
      column => `${decimal(column.version.zeroTo100)} segundos`,
      { prefer: 'min', value: column => column.version.zeroTo100, bestLabel: 'Menor' },
      'Lo que declara la marca'
    ),
    row(
      'Tamaño y manejo',
      'ruido',
      'Ruido a 100 km/h',
      column => `${column.model.tested.noiseDb} decibeles`,
      { prefer: 'min', value: column => column.model.tested.noiseDb, bestLabel: 'Menor' }
    ),
    row('Tamaño y manejo', 'auxilio', 'Rueda de auxilio', column =>
      yesNo(column.version.spareWheel)
    ),
    row('Seguridad', 'airbags', 'Airbags', column => String(column.version.airbags), {
      prefer: 'max',
      value: column => column.version.airbags,
      bestLabel: 'Más',
    }),
    row('Seguridad', 'ayudas', 'Frenado automático, punto ciego y crucero adaptativo', column =>
      yesNo(column.version.aids)
    ),
    row('Seguridad', 'ncap', 'Euro NCAP', column => ({
      value: '5 estrellas',
      note: column.model.euroNcap,
    })),
    row('Pantalla y celular', 'android', 'Android Auto', column =>
      column.model.androidAuto === 'yes'
        ? 'Sí'
        : { value: 'A confirmar', note: 'La ficha dice que sí; el que probaron no lo tenía' }
    ),
    row('Pantalla y celular', 'carplay', 'Apple CarPlay', () => 'Sí'),
    row('Pantalla y celular', 'app', 'App para el celular', column =>
      column.model.app === null ? 'A confirmar' : yesNo(column.model.app)
    ),
    row(
      'Respaldo',
      'garantia',
      'Garantía',
      column => `${column.model.warrantyYears} años o ${thousands(column.model.warrantyKm)} km`,
      { prefer: 'max', value: column => column.model.warrantyYears, bestLabel: 'Mayor' }
    ),
    row(
      'Respaldo',
      'garantia-bateria',
      'Garantía de la batería',
      column => column.model.batteryWarranty
    ),
    row('Respaldo', 'importador', 'Lo trae', column => column.model.importer),
    row('Respaldo', 'desde', 'Se vende acá desde', column => String(column.model.since)),
    row(
      'Respaldo',
      'ventas',
      'Autos vendidos en un mes',
      column => ({
        value: evSold(sales, column.model.slug),
        note: sales.mixed.includes(column.model.slug)
          ? 'Suma el híbrido enchufable del mismo nombre'
          : undefined,
      }),
      {
        prefer: 'max',
        value: column => {
          const units = sales.units[column.model.slug]
          return units === undefined ? null : (units ?? 0)
        },
        bestLabel: 'Más',
      },
      formatEvMonth(sales.month)
    ),
  ]
}

/** The columns of `CompareTable`; `to` gives each its adverts. */
export const evTableColumns = (
  columns: readonly EvColumn[],
  to: (model: EvModel) => string
): CompareColumn[] =>
  columns.map(column => ({
    key: column.model.slug,
    name: `${column.model.brand} ${column.name}`,
    shortName: column.name,
    detail: tablePrice(column.priceUsd),
    image: column.photo,
    to: to(column.model),
  }))

// -- What the daily reading says -----------------------------------------------------------------------

/** «2026-11» → «noviembre de 2026» */
export const formatEvMonth = (month: string): string =>
  new Intl.DateTimeFormat('es-UY', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${month}-15T12:00:00Z`)
  )

function evSold(sales: EvSales, slug: string): string {
  const units = sales.units[slug]
  if (units === undefined) return 'Sin dato'
  const total = sales.floor
  return units === null ? `${total} o menos` : String(units)
}

/** The three of the title, and what their sales say about the BYD. */
export function evSalesStory(sales: EvSales) {
  const slugs = ['byd-yuan-plus', 'gwm-5', 'gac-aion-v']
  const [byd, ...rivals] = slugs.map(slug => sales.units[slug])
  const top = Math.max(...rivals.map(units => units ?? 0))
  // Nothing to say when a figure is missing or none of the three is in the ranking.
  const known = byd !== undefined && !rivals.includes(undefined) && !!(byd || top)
  const close = !!byd && rivals.every(units => !!units && byd <= units * 1.5)
  return {
    lead: !known
      ? null
      : !byd || byd <= top
        ? 'De los tres, no es el que más se vendió.'
        : close
          ? 'Que se venda más no lo separa de los otros dos.'
          : 'De los tres, es el que más se vendió.',
    stats: slugs.map(slug => ({ label: evModel(slug)!.name, value: evSold(sales, slug) })),
  }
}

/** The cars whose page changed since somebody read it and, without any, the days the four were seen the same. */
export function evSheets(sheets: EvWatch['sheets']) {
  const changed = EV_MODELS.filter(
    model => (sheets[model.slug]?.changedAt ?? '').slice(0, 10) > model.verifiedAt
  )
  const read = EV_MODELS.flatMap(model => sheets[model.slug] ?? [])
  const from =
    read
      .map(sheet => sheet.since)
      .sort()
      .at(-1) ?? ''
  const to = read.map(sheet => sheet.readAt).sort()[0] ?? ''
  // One reading alone compares nothing.
  const same = !changed.length && read.length === EV_MODELS.length
  return { changed, same: same && from.slice(0, 10) < to.slice(0, 10) ? { from, to } : null }
}

/** Whether today's prices still hold what the text says of them. */
export function evPricesHold(offers: EvOffers | null): boolean {
  const from = (slug: string) =>
    Math.min(
      ...evModel(slug)!.versions.map(
        version => evColumn({ slug, version: version.id }, offers).priceUsd
      )
    )
  const [byd, ora, aion, ex5] = ['byd-yuan-plus', 'gwm-5', 'gac-aion-v', 'geely-ex5'].map(from)
  const { price, patente } = evByd(offers)
  return ora! < Math.min(byd!, aion!, ex5!) && byd! > aion! && price > 0 && patente > 0
}

// -- «¿Vale la pena pagar más por el BYD?» ------------------------------------------------------------

/** What the Yuan Plus Luxury costs and gives over a rival, for the three figures of that section. */
export function evByd(offers: EvOffers | null) {
  const byd = evColumn({ slug: 'byd-yuan-plus', version: 'luxury' }, offers)
  const ora = evColumn({ slug: 'gwm-5', version: 'high' }, offers)
  return {
    price: byd.priceUsd - ora.priceUsd,
    patente: byd.patenteUyu - ora.patenteUyu,
    road: byd.range.road - ora.range.road,
  }
}

/** Declared against measured, every version that was tested. */
export const EV_RANGE_ROWS = EV_MODELS.map(model => {
  const version = model.versions.find(item => item.id === model.tested.version)!
  return {
    car: `${model.name} ${version.name}`,
    declared: `${version.nedcKm} km`,
    road: `${model.tested.road} km`,
    city: `${model.tested.city} km`,
    less: `${Math.round((1 - model.tested.road / version.nedcKm) * 100)} % menos`,
  }
})

/** What to have in writing before leaving a deposit. */
export const EV_BUYING_STEPS = [
  {
    title: 'Pedí el precio final por escrito',
    text: 'Con empadronamiento, primera patente y gestoría. Preguntá si vale también en enero de 2027.',
  },
  {
    title: 'Confirmá la versión',
    text: 'Pedí que figuren el frenado automático, el aviso de punto ciego y la rueda de auxilio.',
  },
  {
    title: 'Conectá tu celular en la prueba de manejo',
    text: 'Abrí Waze con Android Auto o CarPlay. En el Aion V y el EX5 es lo primero que hay que mirar.',
  },
  {
    title: 'Preguntá por el service',
    text: 'Cada cuántos kilómetros toca, cuánto sale y para cuándo dan fecha hoy.',
  },
  {
    title: 'Averiguá qué cargador incluye',
    text: 'El de pared y su instalación pueden ir aparte.',
  },
] as const

// -- The page ------------------------------------------------------------------------------------------

export const ELECTRIC_CAR_COMPARE_SOURCES: readonly PageSource[] = [
  {
    label: 'Ficha técnica del Yuan Plus, octubre de 2026',
    url: 'https://byd.com.uy/autos/byd-yuan-plus/',
    publisher: 'BYD Uruguay',
  },
  {
    label: 'Ficha y precios del Aion V',
    url: 'https://www.gacmotor.uy/modelos/aionV',
    publisher: 'GAC Uruguay',
  },
  {
    label: 'Ficha y precios del ORA 5',
    url: 'https://gwm.com.uy/modelos/ora-5',
    publisher: 'GWM Uruguay',
  },
  {
    label: 'Ficha técnica del EX5',
    url: 'https://geely.com.uy/modelo/ex5/',
    publisher: 'Geely Uruguay',
  },
  {
    label: 'Prueba del Yuan Plus de 60,48 kWh (2022)',
    url: 'https://www.autoblog.com.uy/2022/10/prueba-byd-yuan-plus-ev480-gs-at-6048.html',
    publisher: 'Autoblog Uruguay',
  },
  {
    label: 'Lanzamiento del Yuan Plus actual, con sus dos versiones',
    url: 'https://www.autoblog.com.uy/2025/03/lanzamiento-byd-yuan-plus-my2025.html',
    publisher: 'Autoblog Uruguay',
  },
  {
    label: 'Prueba del Aion V Max',
    url: 'https://www.autoblog.com.uy/2025/09/prueba-gac-aion-v-7526-kwh.html',
    publisher: 'Autoblog Uruguay',
  },
  {
    label: 'Lanzamiento del Aion V Plus',
    url: 'https://www.autoblog.com.uy/2026/06/lanzamiento-gac-aion-v-plus.html',
    publisher: 'Autoblog Uruguay',
  },
  {
    label: 'Prueba del ORA 5 High',
    url: 'https://www.autoblog.com.uy/2027/06/prueba-gwm-ora-5-high-583-kwh.html',
    publisher: 'Autoblog Uruguay',
  },
  {
    label: 'Prueba del EX5 Max',
    url: 'https://www.autoblog.com.uy/2025/07/prueba-geely-ex5-max-6022-kwh.html',
    publisher: 'Autoblog Uruguay',
  },
  {
    label: 'La renovación del Yuan Plus presentada en Europa',
    url: 'https://www.autoblog.com.uy/2026/03/mejoras-sustanciales-byd-presenta-en.html',
    publisher: 'Autoblog Uruguay',
  },
  {
    label: 'Eléctricos más vendidos de cada mes, con datos de ACAU',
    url: 'https://electricos.uy/vehiculos/mas-vendidos',
    publisher: 'electricos.uy',
  },
  {
    label: 'Ensayo de choque del ORA 5',
    url: 'https://www.euroncap.com/assessments/gwm/ora+5/1245/',
    publisher: 'Euro NCAP',
  },
  {
    label: 'Cinco estrellas para el ATTO 3, como se llama en Europa el Yuan Plus (2022)',
    url: 'https://www.euroncap.com/press-media/eight-manufacturers-achieve-euro-ncap-5-stars-in-impressive-car-line-up/',
    publisher: 'Euro NCAP',
  },
  {
    label: 'Qué permite la app de BYD',
    url: 'https://www.byd.com/mx/BYD-App',
    publisher: 'BYD México',
  },
  {
    label: 'Patente 2027 de los eléctricos',
    url: 'https://www.gub.uy/congreso-intendentes/comunicacion/noticias/congreso-intendentes-resolvio-valor-patente-rodados-2027',
    publisher: 'Congreso de Intendentes',
  },
]

export const ELECTRIC_CAR_COMPARE_FAQS: readonly FaqItem[] = [
  {
    id: 'waze',
    question: '¿Puedo usar Waze en la pantalla de un BYD Yuan Plus?',
    answer:
      'Sí. Conectás el celular con Android Auto o CarPlay, sin cable, y Waze aparece en la pantalla del auto. No hace falta desbloquear nada.',
  },
  {
    id: 'mas-autonomia',
    question: '¿Cuál tiene más autonomía: Yuan Plus, Aion V u ORA 5?',
    answer:
      'El Aion V. Con la batería grande, Autoblog Uruguay midió 482 km en ruta. En la misma prueba el Yuan Plus de 60 kWh hizo 357 km y el ORA 5, 339 km.',
  },
  {
    id: 'mas-barato',
    question: '¿Cuál es el más barato?',
    answer:
      'El ORA 5: la versión Middle salía US$ 24.990 y la High US$ 27.490 el 27 de diciembre de 2026. El Aion V arrancaba en US$ 28.990 y el Yuan Plus en US$ 30.990.',
  },
  {
    id: 'patente',
    question: '¿Cuánta patente pagan en 2027?',
    answer:
      'Un eléctrico 0 km paga 4 % de su valor sin IVA si ese valor está entre US$ 19.000 y US$ 25.000, y 5 % si lo pasa. Con IVA, el salto está cerca de los US$ 30.500: por eso el Yuan Plus y el Aion V Max pagan bastante más que el ORA 5 y el Aion V Plus.',
    link: { to: '/calculadora-de-patente-uruguay', label: 'Calculá la patente' },
  },
  {
    id: 'desbloquear',
    question: '¿Desbloquear la pantalla de un BYD anula la garantía?',
    answer:
      'No encontramos una respuesta oficial de BYD Uruguay. Pedila por escrito al vendedor antes de tocar nada.',
  },
]

export const ELECTRIC_CAR_COMPARE_PAGE: ContentPageMeta = {
  path: ELECTRIC_CAR_COMPARE_PATH,
  title: 'Yuan Plus, Aion V u ORA 5: cuál conviene',
  description:
    'Precio, autonomía medida en ruta, carga, baúl y patente del BYD Yuan Plus, GAC Aion V, GWM ORA 5 y Geely EX5, con lo bueno y lo malo de cada uno.',
  h1: 'Yuan Plus, Aion V, ORA 5 o EX5: cuál te conviene',
  eyebrow: 'AUTOS ELÉCTRICOS',
  icon: 'mdi-car-electric',
  verifiedAt: ELECTRIC_CAR_COMPARE_VERIFIED_AT,
  sources: ELECTRIC_CAR_COMPARE_SOURCES,
  sourcesNote:
    'Las estrellas del Aion V y del EX5 las publican sus marcas. Lo que cuentan los dueños sale de r/AutosUy: son opiniones, no mediciones.',
  faqs: ELECTRIC_CAR_COMPARE_FAQS,
  related: [
    { to: '/autos-0km-uruguay', label: 'Los avisos de autos 0 km, con el precio de hoy' },
    {
      to: '/que-revisar-al-comprar-un-auto-electrico-uruguay',
      label: 'Qué revisar antes de comprar un eléctrico',
    },
    { to: '/impuesto-autos-electricos-uruguay', label: 'Qué impuesto pagan desde enero de 2027' },
    { to: '/calculadora-de-patente-uruguay', label: 'Cuánta patente paga cada auto' },
    { to: '/comparar-autos-usados-uruguay', label: 'Comparar modelos usados' },
  ],
}
