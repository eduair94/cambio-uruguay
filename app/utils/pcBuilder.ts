// La lógica compartida (servidor y navegador) de las tres páginas para armar una PC:
// `/armar-pc-uruguay`, `/componentes-pc-uruguay` y `/analisis-computadoras-uruguay`.
//
// Las formas guardadas las escribe `sync_computadoras.ts` (`classes/computadoras/types.ts`); los
// presupuestos, los usos, los pesos del índice y el consumo de más de un procesador son un espejo de
// `classes/computadoras/`, cotejado por `tests/computadoras/app_mirror.test.ts`.
//
// `app/utils` es un namespace plano de auto-imports: todo lo de acá lleva prefijo `pc`/`PC_`/`Pc`.

import { FRANCHISE_ANNUAL_USD, FRANCHISE_MAX_SHIPMENTS } from './importRules'

export const PC_BUILDER_PATH = '/armar-pc-uruguay'
export const PC_PARTS_PATH = '/componentes-pc-uruguay'
export const PC_ANALYSIS_PATH = '/analisis-computadoras-uruguay'
export const PC_BUILDS_ID = 'uy-computadoras-armados'
export const PC_ANALYSIS_ID = 'uy-computadoras-analisis'
export const PC_ABROAD_ID = 'uy-computadoras-eeuu'
export const PC_PHOTOS_ID = 'uy-computadoras-fotos'

/** En el orden en que se decide una PC: cada pieza limita a la que sigue. */
export const PC_ROLES = Object.freeze([
  'cpu',
  'cooler',
  'motherboard',
  'ram',
  'gpu',
  'storage',
  'psu',
  'case',
] as const)
export type PcRole = (typeof PC_ROLES)[number]
export const pcIsRole = (value: string): value is PcRole =>
  (PC_ROLES as readonly string[]).includes(value)

export const PC_ROLE_LABEL: Readonly<Record<PcRole, string>> = Object.freeze({
  cpu: 'Procesador',
  cooler: 'Cooler',
  motherboard: 'Mother',
  ram: 'Memoria RAM',
  gpu: 'Placa de video',
  storage: 'Disco',
  psu: 'Fuente',
  case: 'Gabinete',
})
export const PC_ROLE_PLURAL: Readonly<Record<PcRole, string>> = Object.freeze({
  cpu: 'Procesadores',
  cooler: 'Coolers',
  motherboard: 'Mothers',
  ram: 'Memorias RAM',
  gpu: 'Placas de video',
  storage: 'Discos',
  psu: 'Fuentes',
  case: 'Gabinetes',
})
/**
 * El nombre de una pieza cuando va solo: un título, un botón, un filtro. El sitio se traduce a 39 idiomas
 * por pedazos sueltos, y sin una frase alrededor «Mothers» salía «Madres», «Fuentes», «Orígenes» y
 * «Memorias RAM», «Carnero» (29/12/2026). Dentro de una frase va `PC_ROLE_PLURAL`.
 */
export const PC_ROLE_TITLE: Readonly<Record<PcRole, string>> = Object.freeze({
  cpu: 'Procesadores',
  cooler: 'Coolers de procesador',
  motherboard: 'Motherboards',
  ram: 'Memorias RAM para PC',
  gpu: 'Placas de video',
  storage: 'Discos SSD y HDD',
  psu: 'Fuentes de alimentación',
  case: 'Gabinetes de PC',
})
export const PC_ROLE_ICON: Readonly<Record<PcRole, string>> = Object.freeze({
  cpu: 'mdi-cpu-64-bit',
  cooler: 'mdi-fan',
  motherboard: 'mdi-developer-board',
  ram: 'mdi-memory',
  gpu: 'mdi-expansion-card',
  storage: 'mdi-harddisk',
  psu: 'mdi-power-plug-outline',
  case: 'mdi-desktop-tower',
})

export type PcRamType = 'ddr3' | 'ddr4' | 'ddr5'
export type PcDriveType = 'nvme' | 'ssd' | 'hdd' | 'emmc' | 'unknown'

export interface PcOfferFacts {
  brand?: string | null
  year?: number | null
  socket?: string | null
  /** Procesador: los chipsets que lo aceptan, y los que lo aceptan con la BIOS al día. */
  chipsets?: string[]
  biosChipsets?: string[]
  /** Procesador: el índice de sus gráficos integrados; null si sin placa no da imagen. */
  graphics?: number | null
  coolerIncluded?: boolean
  /** Procesador: el nivel de cooler que pide. Cooler: el que da. */
  coolerLevel?: 1 | 2 | 3 | null
  chipset?: string | null
  ramType?: PcRamType | null
  gb?: number | null
  sodimm?: boolean
  driveType?: PcDriveType | null
  vramGb?: number | null
  /** Placa de video: la fuente que pide. */
  needsWatts?: number | null
  watts?: number | null
  /** Fuente: el título dice una certificación 80 Plus. */
  certified?: boolean
}

/** Una oferta como la entrega la API. */
export interface PcOffer {
  id: string
  source: 'store' | 'mercadolibre' | 'facebook'
  /** La clave de la tienda; null en Mercado Libre y Marketplace. */
  store: string | null
  sellerName: string | null
  role: PcRole
  slug: string
  label: string
  title: string
  url: string
  image: string | null
  /** Una foto de producto de esa pieza, por si la del aviso falta o no carga. */
  stock?: string
  condition: 'new' | 'used'
  price: number
  currency: 'UYU' | 'USD'
  priceUsd: number
  priceUyu: number
  currencyInferred: boolean
  facts: PcOfferFacts
  /** Procesador y placa: su índice de rendimiento, de 1 a 100. */
  score: number | null
  /** Su precio cierra con la mediana de su pieza. */
  credible: boolean
  medianUsd: number | null
  /** Cuánto menos pide que la mediana de su pieza en el mismo estado (negativo: pide más). */
  belowPct: number | null
  department: string | null
  /** La ficha del aviso en el directorio de usadas. */
  listing: string | null
  firstSeen: string
  lastSeen: string
}
/** Como está guardada: `sellerId` identifica a un particular y no sale de la API. */
export interface PcStoredOffer extends Omit<PcOffer, 'store'> {
  sellerId: string
  slugs: string[]
}

/**
 * Lo que piden por ese modelo en EE.UU. (`sync_computadoras_eeuu.ts`), sin impuestos ni envío. En
 * eBay siempre cuenta como usado: la fuente no dice el estado.
 */
export interface PcUsPrice {
  slug: string
  role: PcRole
  label: string
  /** `other`: otra tienda de usados o reacondicionados (`seller`). */
  store: 'amazon' | 'ebay' | 'other'
  condition: 'new' | 'used'
  usd: number
  medianUsd: number
  n: number
  title: string
  /** Amazon: el producto. Las demás: la búsqueda del modelo. */
  url: string
  /** Qué tienda es, cuando `store` es `other`. */
  seller?: string
  image: string | null
  day: string
}

export function pcPublicOffer(row: PcStoredOffer): PcOffer {
  const { sellerId, slugs: _slugs, ...offer } = row
  return {
    ...offer,
    store: row.source === 'store' ? sellerId.replace(/^store:/, '') : null,
  }
}

// ── Compatibilidad ─────────────────────────────────────────────────────────

export type PcParts = Partial<Record<PcRole, PcOffer>>

export interface PcIssue {
  id: string
  /** `error`: no entra o no enciende. `warning`: entra, pero hay algo para confirmar. */
  level: 'error' | 'warning'
  roles: PcRole[]
  /** La pieza que conviene cambiar para resolverlo. */
  fix: PcRole
  text: string
}

/** Un procesador de los que más consumen le pide esto de más a la fuente que recomienda la placa. */
export const PC_HUNGRY_CPU_WATTS = 100
/**
 * Desde qué año una placa sigue recibiendo drivers para juegos: Nvidia los cerró para las GTX 900 y
 * 1000 en octubre de 2025, y AMD ya había dejado las RX 400, 500 y Vega en mantenimiento.
 */
export const PC_GPU_SUPPORTED_FROM = 2018
/** Una placa que rinde mucho más que el procesador espera por él. */
const CPU_BEHIND_GPU = 0.7

export function pcNeedsWatts(parts: PcParts): number | null {
  const base = parts.gpu?.facts.needsWatts
  if (!base) return null
  return base + (parts.cpu?.facts.coolerLevel === 3 ? PC_HUNGRY_CPU_WATTS : 0)
}

const ddr = (type: PcRamType) => type.toUpperCase()

/** Lo que no entra, lo que no anda y lo que conviene confirmar antes de comprar. */
export function pcIssues(parts: PcParts): PcIssue[] {
  const { cpu, cooler, motherboard: board, ram, gpu, storage, psu } = parts
  const out: PcIssue[] = []
  const add = (
    id: string,
    level: PcIssue['level'],
    roles: PcRole[],
    fix: PcRole,
    text: string
  ): void => {
    out.push({ id, level, roles, fix, text })
  }
  if (cpu && board) {
    const { chipset } = board.facts
    const known = [...(cpu.facts.chipsets ?? []), ...(cpu.facts.biosChipsets ?? [])]
    if (!chipset || !known.length)
      add(
        'cpu-board-unknown',
        'warning',
        ['cpu', 'motherboard'],
        'motherboard',
        'No pudimos comprobar que la mother acepte este procesador: buscá los dos modelos en la lista de compatibilidad del fabricante.'
      )
    else if (cpu.facts.biosChipsets?.includes(chipset))
      add(
        'cpu-board-bios',
        'warning',
        ['cpu', 'motherboard'],
        'motherboard',
        `La ${chipset.toUpperCase()} acepta este procesador sólo con la BIOS actualizada: preguntale al vendedor qué versión trae.`
      )
    else if (!known.includes(chipset))
      add(
        'cpu-board',
        'error',
        ['cpu', 'motherboard'],
        'motherboard',
        cpu.facts.socket && board.facts.socket && cpu.facts.socket !== board.facts.socket
          ? `El procesador usa el zócalo ${cpu.facts.socket} y la mother es ${board.facts.socket}: no entra.`
          : `La ${chipset.toUpperCase()} no acepta este procesador, aunque el zócalo tenga el mismo nombre.`
      )
  }
  if (ram?.facts.sodimm)
    add(
      'ram-sodimm',
      'error',
      ['ram'],
      'ram',
      'Esa memoria es para notebook (SO-DIMM): no entra en una mother de escritorio.'
    )
  if (board && ram?.facts.ramType) {
    if (!board.facts.ramType)
      add(
        'board-ram-unknown',
        'warning',
        ['motherboard', 'ram'],
        'motherboard',
        `El aviso de la mother no dice qué memoria lleva: confirmá que sea ${ddr(ram.facts.ramType)}.`
      )
    else if (board.facts.ramType !== ram.facts.ramType)
      add(
        'board-ram',
        'error',
        ['motherboard', 'ram'],
        'ram',
        `La mother lleva memoria ${ddr(board.facts.ramType)} y la que elegiste es ${ddr(ram.facts.ramType)}.`
      )
  }
  if (board?.facts.ramType === 'ddr3' && storage?.facts.driveType === 'nvme')
    add(
      'board-nvme',
      'error',
      ['motherboard', 'storage'],
      'storage',
      'Las mothers de DDR3 no traen conector para un disco NVMe: elegí un SSD SATA.'
    )
  const watts = pcNeedsWatts(parts)
  if (gpu && psu && watts) {
    if ((psu.facts.watts ?? 0) < watts)
      add(
        'gpu-psu',
        'error',
        ['gpu', 'psu'],
        'psu',
        `Para esta placa hace falta una fuente de ${watts} W o más${psu.facts.watts ? `, y la elegida es de ${psu.facts.watts} W` : ''}.`
      )
    else if (!psu.facts.certified)
      add(
        'psu-certified',
        'warning',
        ['gpu', 'psu'],
        'psu',
        'El aviso de la fuente no dice que sea 80 Plus. Con placa de video conviene una certificada: es la pieza que protege a las demás.'
      )
  }
  if (
    cpu &&
    cooler &&
    cpu.facts.coolerLevel &&
    cooler.facts.coolerLevel &&
    cooler.facts.coolerLevel < cpu.facts.coolerLevel
  )
    add(
      'cooler-small',
      'warning',
      ['cpu', 'cooler'],
      'cooler',
      'El cooler queda chico para este procesador: va a bajar la velocidad para no recalentar.'
    )
  if (storage?.facts.driveType === 'hdd')
    add(
      'storage-hdd',
      'warning',
      ['storage'],
      'storage',
      'Con un disco rígido como único disco, el sistema y los programas abren lento: conviene un SSD.'
    )
  if (gpu?.facts.year && gpu.facts.year < PC_GPU_SUPPORTED_FROM)
    add(
      'gpu-old',
      'warning',
      ['gpu'],
      'gpu',
      `Esta placa es de ${gpu.facts.year} y el fabricante ya no le saca drivers para juegos nuevos: anda, pero cada vez menos títulos la van a soportar.`
    )
  if (cpu?.score && gpu?.score && cpu.score < gpu.score * CPU_BEHIND_GPU)
    add(
      'cpu-behind',
      'warning',
      ['cpu', 'gpu'],
      'cpu',
      'El procesador queda corto para esta placa: en muchos juegos vas a pagar rendimiento que no se usa.'
    )
  return out
}

/** Las piezas que faltan para que la PC encienda y dé imagen. */
export function pcMissing(parts: PcParts): PcRole[] {
  return PC_ROLES.filter(role => {
    if (parts[role]) return false
    if (role === 'cooler') return !!parts.cpu && !parts.cpu.facts.coolerIncluded
    if (role === 'gpu') return !!parts.cpu && parts.cpu.facts.graphics == null
    return true
  })
}

/** ¿Entra en esta PC? Lo que sólo pide confirmar algo cuenta como que sí. */
export function pcFits(offer: PcOffer, parts: PcParts): boolean {
  return !pcIssues({ ...parts, [offer.role]: offer }).some(
    issue => issue.level === 'error' && issue.roles.includes(offer.role)
  )
}

// ── El índice de la PC entera ──────────────────────────────────────────────

/** Espejo de `PERFORMANCE_WEIGHTS` y `DRIVE_INDEX` (`classes/computadoras/performance.ts`). */
export const PC_WEIGHTS = Object.freeze({ cpu: 0.45, gpu: 0.4, ram: 0.1, storage: 0.05 })
export const PC_DRIVE_INDEX: Readonly<Record<PcDriveType, number>> = Object.freeze({
  nvme: 100,
  ssd: 85,
  unknown: 55,
  emmc: 45,
  hdd: 35,
})
export const pcRamIndex = (gb: number): number =>
  Math.max(5, Math.min(100, Math.round((100 * Math.log2(gb / 2)) / 5)))

/** De 1 a 100, en la misma escala que ordena el directorio; null si falta con qué calcularlo. */
export function pcScore(parts: PcParts): number | null {
  const cpu = parts.cpu?.score
  const gpu = parts.gpu ? parts.gpu.score : parts.cpu?.facts.graphics
  const gb = parts.ram?.facts.gb
  if (!cpu || !gpu || !gb || !parts.storage) return null
  return Math.round(
    PC_WEIGHTS.cpu * cpu +
      PC_WEIGHTS.gpu * gpu +
      PC_WEIGHTS.ram * pcRamIndex(gb) +
      PC_WEIGHTS.storage * PC_DRIVE_INDEX[parts.storage.facts.driveType ?? 'unknown']
  )
}

// ── La grilla que publica el job ───────────────────────────────────────────

export const PC_USES = Object.freeze(['juegos', 'trabajo', 'diseno', 'oficina'] as const)
export type PcUse = (typeof PC_USES)[number]
export const PC_USE_LABEL: Readonly<Record<PcUse, string>> = Object.freeze({
  juegos: 'Juegos',
  trabajo: 'Programar y trabajar',
  diseno: 'Diseño y video',
  oficina: 'Oficina y estudio',
})
export const PC_USE_NOTE: Readonly<Record<PcUse, string>> = Object.freeze({
  juegos: 'Prioriza la placa de video y un procesador que no la frene.',
  trabajo: 'Prioriza el procesador y la memoria; la placa casi no cuenta.',
  diseno: 'Reparte entre procesador, placa y memoria.',
  oficina:
    'Navegar, planillas y videollamadas: pasado cierto punto, gastar más no se nota y no te lo sumamos.',
})
export const PC_MODES = Object.freeze(['mixto', 'nuevo'] as const)
export type PcMode = (typeof PC_MODES)[number]
export const PC_MODE_LABEL: Readonly<Record<PcMode, string>> = Object.freeze({
  mixto: 'Nuevo y usado',
  nuevo: 'Todo nuevo',
})

export interface PcBuild {
  parts: Array<{
    role: PcRole
    offer: string
    label: string
    priceUsd: number
    condition: 'new' | 'used'
  }>
  totalUsd: number
  score: number
  cpuScore: number
  gpuScore: number
}
export interface PcBuildGrid {
  generatedAt: string
  budgets: number[]
  builds: PcBuild[]
  grid: Record<PcUse, Record<PcMode, number[]>>
}

const steps = (from: number, to: number, by: number) =>
  Array.from({ length: (to - from) / by + 1 }, (_, index) => from + index * by)
/** Los pasos del control de presupuesto, en dólares: los mismos que calcula el job. */
export const PC_BUDGETS: readonly number[] = Object.freeze([
  ...steps(300, 1500, 50),
  ...steps(1600, 3000, 100),
  ...steps(3250, 5000, 250),
])
export const PC_DEFAULT_BUDGET = 1000

export const pcGridBuild = (
  grid: PcBuildGrid,
  use: PcUse,
  mode: PcMode,
  budget: number
): PcBuild | null =>
  grid.builds[grid.grid[use]?.[mode]?.[grid.budgets.indexOf(budget)] ?? -1] ?? null

// ── La consulta del armador: la URL es el armado ───────────────────────────

export interface PcBuilderQuery {
  uso: PcUse
  presupuesto: number
  modo: PcMode
  /** Las ofertas elegidas a mano. Vacío: el armado automático. */
  piezas: string[]
  /** Lo que el lector ya tiene, por modelo (`gpu:rtx-3060`): sirve aunque su aviso se venda. */
  tengo: string[]
  /** Las piezas que se compran en EE.UU. en vez de acá. */
  traer: PcRole[]
  /** Contar lo usado y reacondicionado de allá. Null: lo que diga el modo (`pcUsedAbroad`). */
  usadas: boolean | null
  /** En qué tienda de allá se compra cada una (`gpu:ebay-used`), si el lector eligió. */
  tiendas: string[]
  /** Lo que ya usó este año de la franquicia: envíos y dólares. */
  envios: number
  gastado: number
}

/** Con «Todo nuevo» lo usado de afuera no cuenta, salvo que el lector lo pida. */
export const pcUsedAbroad = (query: Pick<PcBuilderQuery, 'modo' | 'usadas'>): boolean =>
  query.usadas ?? query.modo !== 'nuevo'
/** Vuelve a lo del modo cuando es lo mismo, para que la dirección no lo repita. */
export const pcAllowUsedAbroad = (query: PcBuilderQuery, on: boolean): PcBuilderQuery => ({
  ...query,
  usadas: on === pcUsedAbroad({ modo: query.modo, usadas: null }) ? null : on,
})
export const pcUsId = (row: Pick<PcUsPrice, 'role' | 'store' | 'condition'>): string =>
  `${row.role}:${row.store}-${row.condition}`
/** Elegir una tienda de allá es también traerla. */
export const pcPickAbroad = (query: PcBuilderQuery, row: PcUsPrice): PcBuilderQuery => ({
  ...query,
  tiendas: [...withoutRole(query.tiendas, row.role), pcUsId(row)],
  traer: PC_ROLES.filter(role => role === row.role || query.traer.includes(role)),
})

const US_ID = /^(?:cpu|gpu|ram|storage):(?:amazon|ebay|other)-(?:new|used)$/
const OFFER_ID = /^[a-z0-9][a-z0-9-]{2,90}$/
export const PC_SLUG = /^(?:cpu|gpu|ram|storage|motherboard|psu|case|cooler):[a-z0-9:._-]{1,60}$/

function listOf(value: unknown, pattern: RegExp): string[] {
  const text = (Array.isArray(value) ? value : [value])
    .filter((item): item is string => typeof item === 'string')
    .join(',')
    .slice(0, 1500)
  return [...new Set(text.split(',').filter(item => pattern.test(item)))].slice(0, PC_ROLES.length)
}

export function pcBuilderQuery(raw: Record<string, unknown>): PcBuilderQuery {
  const one = (value: unknown) => String(Array.isArray(value) ? value[0] : (value ?? ''))
  const uso = one(raw.uso)
  const modo = one(raw.modo)
  const asked = Number(one(raw.presupuesto)) || PC_DEFAULT_BUDGET
  const upTo = (value: unknown, max: number) =>
    Math.min(max, Math.max(0, Math.round(Number(one(value))) || 0))
  const usadas = one(raw.usadas)
  return {
    uso: PC_USES.find(item => item === uso) ?? 'juegos',
    modo: PC_MODES.find(item => item === modo) ?? 'mixto',
    // El paso más cercano: el armado sale de una grilla.
    presupuesto: PC_BUDGETS.reduce((best, step) =>
      Math.abs(step - asked) < Math.abs(best - asked) ? step : best
    ),
    piezas: listOf(raw.piezas, OFFER_ID),
    tengo: listOf(raw.tengo, PC_SLUG),
    traer: listOf(raw.traer, /^[a-z]+$/).filter(pcIsRole),
    usadas: usadas === 'si' ? true : usadas === 'no' ? false : null,
    tiendas: listOf(raw.tiendas, US_ID),
    envios: upTo(raw.envios, FRANCHISE_MAX_SHIPMENTS),
    gastado: upTo(raw.gastado, FRANCHISE_ANNUAL_USD),
  }
}

export function pcBuilderParams(query: PcBuilderQuery): Record<string, string> {
  return {
    ...(query.uso !== 'juegos' ? { uso: query.uso } : {}),
    ...(query.presupuesto !== PC_DEFAULT_BUDGET ? { presupuesto: String(query.presupuesto) } : {}),
    ...(query.modo !== 'mixto' ? { modo: query.modo } : {}),
    ...(query.piezas.length ? { piezas: query.piezas.join(',') } : {}),
    ...(query.tengo.length ? { tengo: query.tengo.join(',') } : {}),
    ...(query.traer.length ? { traer: query.traer.join(',') } : {}),
    ...(query.usadas !== null ? { usadas: query.usadas ? 'si' : 'no' } : {}),
    ...(query.tiendas.length ? { tiendas: query.tiendas.join(',') } : {}),
    ...(query.envios ? { envios: String(query.envios) } : {}),
    ...(query.gastado ? { gastado: String(query.gastado) } : {}),
  }
}

export interface PcSlot {
  offer: PcOffer
  /** Ya la tiene: no suma al total. */
  owned: boolean
  /** Dónde se compraría en EE.UU.: lo que eligió el lector o, si no, lo que conviene. */
  us?: PcUsPrice
  /** Todo lo que se leyó de ese modelo en EE.UU., también lo usado, de menor a mayor. */
  usOptions?: PcUsPrice[]
  /** Se compra allá: suma por el paquete (`utils/pcImport.ts`), no por la oferta de acá. */
  brought?: boolean
}
export type PcSlots = Partial<Record<PcRole, PcSlot>>

export const pcPartsOf = (slots: PcSlots): PcParts =>
  Object.fromEntries(Object.entries(slots).map(([role, slot]) => [role, slot.offer]))

/** Lo que se compra acá. El armado entero, con lo que viene de EE.UU., es `pcFullTotals`. */
export function pcTotals(slots: PcSlots): { usd: number; uyu: number; toBuy: number } {
  const buy = Object.values(slots).filter(slot => !slot.owned && !slot.brought)
  return {
    usd: Math.round(buy.reduce((sum, slot) => sum + slot.offer.priceUsd, 0)),
    uyu: Math.round(buy.reduce((sum, slot) => sum + slot.offer.priceUyu, 0)),
    toBuy: buy.length,
  }
}

/**
 * Lo mejor de la grilla para completar lo que el lector ya tiene: cada armado publicado con sus
 * piezas en el lugar de las suyas, y el que más rinde de los que entran en el presupuesto y no
 * tienen nada incompatible. Primero los de su uso; si ninguno sirve, los demás.
 */
export function pcBestAround(input: {
  grid: PcBuildGrid
  use: PcUse
  mode: PcMode
  budget: number
  owned: PcParts
  offerOf: (id: string) => PcOffer | undefined
}): PcSlots | null {
  const { grid, use, mode, budget, owned, offerOf } = input
  const ownSlots = Object.fromEntries(
    Object.entries(owned).map(([role, offer]) => [role, { offer, owned: true }])
  ) as PcSlots
  const indexes = (name: PcUse) =>
    [...new Set(grid.grid[name]?.[mode] ?? [])].filter(index => index >= 0)
  const others = PC_USES.filter(name => name !== use)
  for (const pool of [indexes(use), others.flatMap(indexes)]) {
    let best: { slots: PcSlots; score: number; usd: number } | null = null
    for (const index of new Set(pool)) {
      const slots: PcSlots = {}
      for (const part of grid.builds[index]!.parts) {
        const offer = offerOf(part.offer)
        if (offer) slots[part.role] = { offer, owned: false }
      }
      Object.assign(slots, ownSlots)
      const parts = pcPartsOf(slots)
      // El cooler del armado sobra si el procesador del lector ya trae el suyo.
      if (owned.cpu?.facts.coolerIncluded && !owned.cooler) delete slots.cooler
      const { usd } = pcTotals(slots)
      const score = pcScore(parts)
      if (usd > budget || !score || pcMissing(pcPartsOf(slots)).length) continue
      if (pcIssues(parts).some(issue => issue.level === 'error')) continue
      if (!best || score > best.score || (score === best.score && usd < best.usd))
        best = { slots, score, usd }
    }
    if (best) return best.slots
  }
  return null
}

// ── Lo que el lector hace con el armado: cada paso es otra dirección ────────

const boughtIds = (slots: PcSlots, except: PcRole): string[] =>
  Object.entries(slots)
    .filter(([role, slot]) => role !== except && !slot.owned)
    .map(([, slot]) => slot.offer.id)
const withoutRole = (tengo: readonly string[], role: PcRole) =>
  tengo.filter(slug => !slug.startsWith(`${role}:`))
const notBrought = (query: PcBuilderQuery, role: PcRole) => ({
  traer: query.traer.filter(item => item !== role),
  tiendas: withoutRole(query.tiendas, role),
})

/** Otro uso, otra plata u otro modo: se busca todo de nuevo. Queda lo que ya tiene y su franquicia. */
export const pcRestart = (
  query: PcBuilderQuery,
  change: Partial<PcBuilderQuery>
): PcBuilderQuery => ({ ...query, piezas: [], traer: [], tiendas: [], ...change })

/** Elige una oferta para esa pieza: las demás quedan como están. */
export const pcChoose = (
  query: PcBuilderQuery,
  slots: PcSlots,
  offer: PcOffer
): PcBuilderQuery => ({
  ...query,
  piezas: [...boughtIds(slots, offer.role), offer.id],
  tengo: withoutRole(query.tengo, offer.role),
  ...notBrought(query, offer.role),
})
/** La saca del armado (la placa, si el procesador da imagen; el cooler, si ya trae uno). */
export const pcDrop = (query: PcBuilderQuery, slots: PcSlots, role: PcRole): PcBuilderQuery => ({
  ...query,
  piezas: boughtIds(slots, role),
  tengo: withoutRole(query.tengo, role),
  ...notBrought(query, role),
})
/** La marca como propia. Con el armado automático, el resto se vuelve a buscar con toda la plata. */
export const pcOwn = (
  query: PcBuilderQuery,
  slots: PcSlots,
  role: PcRole,
  slug: string
): PcBuilderQuery => ({
  ...query,
  piezas: query.piezas.length ? boughtIds(slots, role) : [],
  tengo: [...withoutRole(query.tengo, role), slug],
  ...notBrought(query, role),
})
export function pcUnown(query: PcBuilderQuery, slots: PcSlots, role: PcRole): PcBuilderQuery {
  const slot = slots[role]
  return query.piezas.length && slot
    ? pcChoose(query, slots, slot.offer)
    : { ...query, tengo: withoutRole(query.tengo, role) }
}

export type PcStatus = 'ok' | 'preparing' | 'unavailable'

/** Una PC usada que se vende armada, para comparar con el mismo dinero. */
export interface PcArmed {
  slug: string
  title: string
  image: string | null
  price: number
  currency: 'UYU' | 'USD'
  priceUsd: number
  score: number
  specs: string[]
}

export interface PcBuilderResponse {
  status: PcStatus
  generatedAt: string
  /** Null: con ese presupuesto no hay con qué armarla entera. */
  slots: PcSlots | null
  /** Lo que venía en la dirección y ya no está publicado. */
  gone: number
  /** El presupuesto más bajo que alcanza para este uso y este modo. */
  minBudget: number | null
  /** Cuánto rinde el mejor armado de cada presupuesto, en este uso y este modo. */
  curve: Array<{ budgetUsd: number; totalUsd: number; score: number }>
  /** El mismo presupuesto en el otro modo. */
  other: { mode: PcMode; totalUsd: number; score: number } | null
  armed: PcArmed[]
}

export const pcEmptyBuilder = (status: PcStatus): PcBuilderResponse => ({
  status,
  generatedAt: '',
  slots: null,
  gone: 0,
  minBudget: null,
  curve: [],
  other: null,
  armed: [],
})

const CURVE_BUDGETS = [500, 700, 1000, 1500, 2000, 3000, 4000]
export function pcCurve(grid: PcBuildGrid, use: PcUse, mode: PcMode): PcBuilderResponse['curve'] {
  const seen = new Set<PcBuild>()
  return CURVE_BUDGETS.flatMap(budgetUsd => {
    const build = pcGridBuild(grid, use, mode, budgetUsd)
    // Dos presupuestos con el mismo armado: gastar más no cambia nada, y se muestra una vez.
    if (!build || seen.has(build)) return []
    seen.add(build)
    return [{ budgetUsd, totalUsd: build.totalUsd, score: build.score }]
  })
}

/** Lo que decide la pieza, en pocas palabras: lo que se mira al compararla con otra. */
export function pcFactLine(offer: PcOffer): string {
  const { facts } = offer
  const parts: Array<string | null | undefined | false> = []
  if (offer.role === 'cpu')
    parts.push(
      facts.socket,
      facts.graphics == null ? 'sin gráficos integrados' : 'con gráficos integrados',
      facts.coolerIncluded ? 'trae cooler' : 'sin cooler'
    )
  if (offer.role === 'motherboard')
    parts.push(facts.socket, facts.ramType ? ddr(facts.ramType) : 'no dice la memoria')
  if (offer.role === 'gpu')
    parts.push(
      facts.vramGb && `${facts.vramGb} GB`,
      facts.needsWatts && `pide fuente de ${facts.needsWatts} W`
    )
  if (offer.role === 'psu') parts.push(facts.certified ? '80 Plus' : 'no dice certificación')
  if (offer.role === 'ram') parts.push(facts.sodimm && 'para notebook')
  if (offer.role === 'cooler')
    parts.push(
      facts.coolerLevel === 3
        ? 'alcanza para los procesadores que más calientan'
        : facts.coolerLevel === 1
          ? 'para procesadores de bajo consumo'
          : null
    )
  return parts.filter(Boolean).join(' · ')
}

// ── La respuesta del armador ───────────────────────────────────────────────

/** Todo menos lo que hay que ir a buscar a la base (las PC armadas). La usan la ruta y su prueba. */
export function pcBuilderAnswer(
  offers: readonly PcStoredOffer[],
  grid: PcBuildGrid | null,
  query: PcBuilderQuery,
  abroad: readonly PcUsPrice[] = []
): PcBuilderResponse {
  if (!grid || !offers.length) return pcEmptyBuilder('preparing')
  const byId = new Map(offers.map(offer => [offer.id, offer]))
  const mode = PC_MODES.find(item => item !== query.modo)!
  const other = pcGridBuild(grid, query.uso, mode, query.presupuesto)
  const { slots, gone } = pcSlotsFor(offers, byId, grid, query)
  const first = grid.grid[query.uso][query.modo].findIndex(index => index >= 0)
  return {
    status: 'ok',
    generatedAt: grid.generatedAt,
    slots: slots && withUsPrices(slots, abroad, query),
    gone,
    minBudget: grid.budgets[first] ?? null,
    curve: pcCurve(grid, query.uso, query.modo),
    other: other && { mode, totalUsd: other.totalUsd, score: other.score },
    armed: [],
  }
}

/** Una usada tiene que costar al menos esto menos que una nueva para ponerla en su lugar. */
export const PC_USED_MIN_DISCOUNT = 0.15

/** Los precios de EE.UU. de cada pieza que se compra, y dónde conviene comprarla. */
function withUsPrices(
  slots: PcSlots,
  abroad: readonly PcUsPrice[],
  query: PcBuilderQuery
): PcSlots {
  return Object.fromEntries(
    Object.entries(slots).map(([role, slot]) => {
      const usOptions = abroad
        .filter(row => row.slug === slot.offer.slug)
        .sort((a, b) => a.usd - b.usd)
      if (!usOptions.length || slot.owned) return [role, slot]
      const allowed = usOptions.filter(row => row.condition === 'new' || pcUsedAbroad(query))
      const asNew = (row: PcUsPrice) =>
        row.condition === 'new' ? row.usd : row.usd / (1 - PC_USED_MIN_DISCOUNT)
      const us =
        allowed.find(row => query.tiendas.includes(pcUsId(row))) ??
        [...allowed].sort((a, b) => asNew(a) - asNew(b))[0]
      return [
        role,
        { ...slot, usOptions, us, brought: !!us && query.traer.includes(role as PcRole) },
      ]
    })
  )
}

/** Lo elegido a mano viaja en la dirección; si no hay nada, sale de la grilla del job. */
function pcSlotsFor(
  offers: readonly PcStoredOffer[],
  byId: ReadonlyMap<string, PcStoredOffer>,
  grid: PcBuildGrid,
  query: PcBuilderQuery
): { slots: PcSlots | null; gone: number } {
  const offerOf = (id: string): PcOffer | undefined => {
    const offer = byId.get(id)
    return offer && pcPublicOffer(offer)
  }
  let gone = 0
  const owned: PcParts = {}
  for (const slug of query.tengo) {
    // De cualquier aviso de ese modelo se saben los datos que deciden con qué entra.
    const offer = offers.find(item => item.slug === slug)
    if (offer) owned[offer.role] = pcPublicOffer(offer)
    else gone++
  }
  if (!query.piezas.length && Object.keys(owned).length) {
    const { uso: use, modo: mode, presupuesto: budget } = query
    return { slots: pcBestAround({ grid, use, mode, budget, owned, offerOf }), gone }
  }
  const ids = query.piezas.length
    ? query.piezas
    : (pcGridBuild(grid, query.uso, query.modo, query.presupuesto)?.parts.map(part => part.offer) ??
      [])
  if (!ids.length) return { slots: null, gone }
  const slots: PcSlots = {}
  for (const id of ids) {
    const offer = offerOf(id)
    if (offer) slots[offer.role] = { offer, owned: false }
    else gone++
  }
  for (const [role, offer] of Object.entries(owned)) slots[role as PcRole] = { offer, owned: true }
  return { slots, gone }
}
