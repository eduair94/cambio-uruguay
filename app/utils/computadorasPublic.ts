// Espejo de las formas PÚBLICAS de `classes/computadoras/types.ts` (lo que el job
// `sync_computadoras.ts` escribe en la APP DB). Escrito a mano y no re-exportado: `app/` es otro
// `package.json`, otro build y otro deploy, y no puede importar de la raíz (AGENTS.md de la raíz).
//
// Tres colecciones:
//   * `computercatalog` → una fila por AVISO vigente (`ComputerPublicListing`): una computadora o
//                         una pieza suelta, con lo que se leyó de ella y lo que cuesta armarla.
//   * `computerparts`   → una fila por IDENTIDAD de pieza (`ComputerPublicPart`, `slug` como
//                         `cpu:i5-12400f`), con su precio nuevo y usado de hoy en Uruguay.
//   * `computermetas`   → `{ key, generatedAt, meta }`; `key: "uy-computadoras"` lleva
//                         `ComputerPublicMeta` adentro de `meta`.
//
// `app/utils` es un namespace PLANO de auto-imports: todo lo exportado lleva prefijo
// `computer`/`COMPUTER_`.

import type { MaybeClosed } from './closedScope'

export type ComputerPublicSource = 'facebook' | 'mercadolibre'

/** Una computadora entera… */
export type ComputerPublicMachineKind = 'notebook' | 'desktop' | 'all-in-one' | 'mini-pc'
/** …o una pieza suelta. `combo` = mother + procesador (y a veces RAM) vendidos juntos. */
export type ComputerPublicPartKind =
  'gpu' | 'cpu' | 'ram' | 'storage' | 'motherboard' | 'psu' | 'combo'
export type ComputerPublicKind = ComputerPublicMachineKind | ComputerPublicPartKind

/** El rol de una pieza dentro de una computadora (y la tabla de precios). */
export type ComputerPublicPartRole =
  'cpu' | 'gpu' | 'ram' | 'storage' | 'motherboard' | 'psu' | 'case'

/** El estado que declara el vendedor: el selector de Facebook o la condición de ML. */
export type ComputerPublicCondition = 'new' | 'like-new' | 'good' | 'fair'

/** Lo que el propio texto del aviso dice que falla. Nunca una conclusión nuestra. */
export type ComputerPublicFault =
  | 'no-enciende'
  | 'no-da-video'
  | 'para-repuesto'
  | 'pantalla'
  | 'teclado'
  | 'bateria'
  | 'bloqueada'
  | 'sin-disco'
  | 'sin-cargador'
  | 'falla'

export type ComputerPublicVerdict = 'muy-por-debajo' | 'por-debajo' | 'parejo' | 'por-encima'

/** De dónde sale cada dato leído: el título, la descripción de la ficha, el selector de Facebook o
 * una foto del aviso (`photo`: lo transcribió un modelo de visión de una captura o una etiqueta). */
export type ComputerPublicBasis = 'title' | 'description' | 'facebook' | 'mercadolibre' | 'photo'

/** Los datos que una foto del aviso puede completar (`PhotoSpecField` del backend). */
export type ComputerPublicPhotoField =
  'cpu' | 'gpu' | 'ram' | 'storage' | 'screen' | 'psu' | 'chipset'

/**
 * Lo que salió de las fotos del aviso (`currency-computadoras-photos`): qué datos, y la foto que
 * sostiene más de ellos, como nombre en el bucket de fotos (`fb/<id>/<hash>.jpg`). El renglón
 * transcrito no se publica: una captura de pantalla puede mostrar datos del vendedor.
 */
export interface ComputerPublicPhotoRead {
  fields: ComputerPublicPhotoField[]
  photo: string | null
}

export interface ComputerPublicCpu {
  brand: 'intel' | 'amd' | 'apple'
  /** `core-i5`, `core-ultra-7`, `ryzen-5`, `apple-m`, `celeron`, `xeon`, `fx`… */
  family: string
  /** El modelo exacto («12400F», «5700G», «M2 Pro»); null cuando el aviso sólo dice «i7». */
  model: string | null
  /** La identidad que se valúa (`cpu:i5-12400f`); null sin modelo exacto. */
  slug: string | null
  label: string
  generation: number | null
  socket: string | null
  ramType: 'ddr3' | 'ddr4' | 'ddr5' | null
  /** Procesador de notebook (U/H/HS/HX/P…). */
  mobile: boolean
  /** Año aproximado de lanzamiento de la SERIE (no del modelo exacto). */
  year: number | null
  basis: ComputerPublicBasis
}

export interface ComputerPublicGpu {
  brand: 'nvidia' | 'amd' | 'intel' | 'apple'
  /** El modelo («RTX 3060 Ti», «RX 580»); null en una integrada sin nombre. */
  model: string | null
  slug: string | null
  label: string
  vramGb: number | null
  /** El aviso no dice la memoria: es la única con la que salió ese modelo. */
  vramInferred?: boolean
  /** Tampoco la dice y ese modelo salió con varias: la menor de ellas. */
  vramFloorGb?: number
  integrated: boolean
  year: number | null
  basis: ComputerPublicBasis
}

/**
 * El rendimiento esperado según las piezas declaradas (`classes/computadoras/performance.ts`): un
 * índice de 0 a 100 que ordena la lista, no un benchmark. Espejo de `Performance`.
 */
export interface ComputerPublicPerformance {
  /** El índice del equipo; en una placa o un procesador sueltos, el de la pieza. */
  score: number
  cpu: number | null
  gpu: number | null
  /** null cuando el aviso no declara la memoria o el disco (cuentan como lo más básico). */
  ram: number | null
  storage: number | null
  /** Alguna pieza se estimó por su gama («i7» sin modelo): el índice es un piso. */
  approx: boolean
}

/**
 * Los watts estimados en el enchufe (`classes/computadoras/server.ts`). Espejo de `Power`. La plata la
 * calcula el sitio con la tarifa vigente de UTE (`utils/computerServer.ts`).
 */
export interface ComputerPublicPower {
  /** Prendida sin hacer nada, con la pantalla apagada. */
  idleW: number
  /** El promedio de 24 horas haciendo de servidor en casa. */
  averageW: number
  /** Con el procesador a pleno. */
  loadW: number
  /** Con el procesador y la placa de video a pleno; null sin placa dedicada o si no se conoce su consumo. */
  fullW: number | null
  /** El aviso dice sólo la familia del procesador («i5»). */
  approx: boolean
}

/** Qué tan buena es como servidor en casa. Espejo de `ServerFit`. */
export interface ComputerPublicServerFit {
  score: number
  cpu: number
  ram: number | null
  /** 100 = casi no gasta. */
  power: number
  storage: number | null
  /** 1–100: rendimiento del procesador por watt. */
  efficiency: number
  /** Capacidad por lo que cuesta comprarla y tenerla prendida tres años: sólo ordena, no se muestra. */
  value: number | null
  fit: boolean
}

export interface ComputerPublicDrive {
  /** `unknown`: el aviso dice la capacidad pero no si es SSD o disco rígido («1tb»). Con sólo
   * discos `unknown`, `hasSsd` queda null: la ausencia no es un veredicto. */
  type: 'nvme' | 'ssd' | 'hdd' | 'emmc' | 'unknown'
  gb: number
}

/** Una pieza de la valuación, con su precio nuevo y usado de hoy. */
export interface ComputerPublicValuedPart {
  role: ComputerPublicPartRole
  label: string
  /** Identidad en `computerparts`; null = pieza sin identidad exacta (queda sin precio). */
  slug: string | null
  /** La pieza no la declara el aviso: se supone (mother por socket, fuente por placa, gabinete). */
  estimated: boolean
  newUsd: number | null
  usedUsd: number | null
  newN: number
  usedN: number
  /**
   * Una pieza SUPUESTA (`estimated`) sin precio usado entra al total usado al precio de la nueva
   * más barata (cuartil bajo): `usedUsd` es entonces ese precio nuevo, y la página lo dice.
   * Opcional: las filas escritas antes del 23/11/2026 no lo traen.
   */
  usedFromNew?: boolean
  /**
   * El grupo de `computercomparables` con los avisos de los que sale `usedUsd`; null si no hay precio
   * usado propio. Opcional: las filas escritas antes del 24/12/2026 no lo traen.
   */
  usedSlug?: string | null
}

export interface ComputerPublicValuation {
  parts: ComputerPublicValuedPart[]
  /** Suma de precios NUEVOS, sólo si todas las piezas tienen uno. */
  newTotalUsd: number | null
  /** Suma de medianas USADAS, sólo si todas las piezas tienen una. */
  usedTotalUsd: number | null
  /** Lo que suman las piezas que sí tienen precio (para el parcial; nunca se presenta como total). */
  newPartialUsd: number
  usedPartialUsd: number
  /** Las etiquetas de las piezas sin precio nuevo / usado. */
  missingNew: string[]
  missingUsed: string[]
  /** precio del aviso / referencia. */
  ratio: number | null
  /**
   * Contra qué se midió `ratio`: `used` = la suma de sus piezas usadas de hoy; `new` = la suma de sus
   * piezas nuevas (sólo cuando falta el total usado); `comparables` = la mediana de las máquinas
   * iguales del directorio (`listing.comparables`). Las notebooks, all-in-one y mini PC usan siempre
   * `comparables`: no se arman.
   */
  reference: 'used' | 'new' | 'comparables' | null
  verdict: ComputerPublicVerdict | null
  /** Notebooks, Mac, all-in-one y piezas: la misma cosa nueva hoy (mediana de ML). */
  sameNew: { label: string; medianUsd: number; n: number } | null
}

export interface ComputerPublicComparables {
  /** El grupo de `computercomparables`. Opcional: las filas anteriores al 24/12/2026 no lo traen. */
  id?: string
  label: string
  medianUsd: number
  n: number
  /** `line`: misma línea de notebook (MacBook Air M1, MacBook Pro 2017, ThinkPad T490 con Core i5). */
  basis: 'cpu+gpu' | 'cpu' | 'model' | 'line' | 'part'
}

/** Un aviso de la muestra de una mediana (`classes/computadoras/types.ts`, ComparableListing). */
export interface ComputerPublicComparableListing {
  slug: string
  source: ComputerPublicSource
  title: string
  url: string
  image: string | null
  price: number
  currency: 'UYU' | 'USD'
  priceUsd: number
  department: string | null
  city: string | null
  lastSeen: string
}

/** Una mediana con los avisos que la forman, del más barato al más caro (`computercomparables`). */
export interface ComputerPublicComparableGroup {
  id: string
  label: string
  medianUsd: number
  n: number
  items: ComputerPublicComparableListing[]
}

/** Una oportunidad: cuánto menos pide que su referencia y con qué evidencia. No es una tasación. */
export interface ComputerPublicOpportunity {
  /** `solida` (sólida): piezas usadas completas, o >= 6 iguales por procesador/placa/chip, o >= 5 piezas usadas. */
  tier: 'solida' | 'exploratoria'
  /** Contra qué: sus piezas usadas, las computadoras iguales, o la misma pieza usada. */
  reference: 'used' | 'comparables' | 'part'
  referenceUsd: number
  /** La frase de la referencia: "Notebooks con Apple M1 y 8 GB", "Sus piezas usadas"... */
  referenceLabel: string
  /** Cuántos avisos sostienen la referencia (0 cuando es la suma de sus piezas). */
  n: number
  savingsUsd: number
  /** 0.15-0.55: la parte de la referencia que no pide. */
  savingsPct: number
}

export interface ComputerPublicListing extends MaybeClosed {
  /** `fb-<id>` o `ml-<MLU…>`: la ruta de la ficha. */
  slug: string
  source: ComputerPublicSource
  url: string
  title: string
  image: string | null
  kind: ComputerPublicKind
  kindGroup: 'computer' | 'part'
  price: number
  currency: 'UYU' | 'USD'
  priceUsd: number
  priceUyu: number
  /** Facebook dice «UYU» por defecto; un precio que sólo cierra en dólares se lee en dólares. */
  currencyInferred: boolean
  department: string | null
  city: string | null
  condition: ComputerPublicCondition | null
  /** Tienda oficial de ML; null cuando el origen no lo dice (Facebook). */
  sellerType: 'tienda' | 'particular' | null
  /** La marca del equipo (Dell, HP, Lenovo, Apple, Asus…), cuando se lee. */
  brand: string | null
  cpu: ComputerPublicCpu | null
  cpuBrand: 'intel' | 'amd' | 'apple' | null
  cpuFamily: string | null
  gpu: ComputerPublicGpu | null
  /** Sólo dedicada de escritorio: la identidad de PIEZA de la placa (`gpu:rtx-3060`). */
  gpuSlug: string | null
  /** El modelo de la placa dedicada (`rtx-4060`), también en una notebook: el filtro «Placa de
   * video». Opcional: las filas escritas antes del 18/12/2026 no lo traen. */
  gpuModel?: string | null
  gpuDedicated: boolean | null
  ramGb: number | null
  ramType: 'ddr3' | 'ddr4' | 'ddr5' | null
  storage: ComputerPublicDrive[]
  storageGb: number | null
  hasSsd: boolean | null
  screenInches: number | null
  psuWatts: number | null
  chipset: string | null
  includes: { monitor: boolean; monitorInches: number | null; peripherals: boolean }
  faults: ComputerPublicFault[]
  /** Se leyó la ficha (descripción) además del título. */
  detailRead: boolean
  /** Cuántos datos de los de arriba se leyeron: ordena «los más completos». */
  specCount: number
  valuation: ComputerPublicValuation | null
  comparables: ComputerPublicComparables | null
  /** Notebook: la línea (`macbook-air`, `thinkpad`, `ideapad`...), su etiqueta y el modelo que la sigue. */
  line?: string | null
  lineLabel?: string | null
  model?: string | null
  /** Mac: el año que dice el título (2008-2026). */
  modelYear?: number | null
  /** El aviso pide bastante menos que su referencia, con las reglas de classes/computadoras/opportunity.ts. */
  opportunity?: ComputerPublicOpportunity | null
  /** Opcional por lo mismo que `gpuModel`; null sin procesador ni placa identificados. */
  performance?: ComputerPublicPerformance | null
  /** Opcionales: las filas escritas antes del 27/12/2026 no los traen. */
  power?: ComputerPublicPower | null
  server?: ComputerPublicServerFit | null
  /** Los datos leídos de una foto del aviso; null si todo salió del texto. Opcional: las filas
   * escritas antes del 18/12/2026 no lo traen. */
  photoRead?: ComputerPublicPhotoRead | null
  firstSeen: string
  lastSeen: string
  /** Fecha de publicación del aviso cuando el origen la da (Facebook), si no la primera vista. */
  publishedAt: string
}

export interface ComputerPublicPriceStat {
  medianUsd: number
  p25Usd: number
  minUsd: number
  n: number
}

export interface ComputerPublicPart {
  slug: string
  role: ComputerPublicPartRole
  label: string
  facts: {
    year?: number | null
    socket?: string | null
    ramType?: string | null
    vramGb?: number | null
    gb?: number | null
    driveType?: string | null
    watts?: number | null
    chipset?: string | null
    brand?: string | null
  }
  new:
    | (ComputerPublicPriceStat & {
        sellers: number
        cheapest: { title: string; url: string; priceUsd: number; image: string | null } | null
      })
    | null
  used: ComputerPublicPriceStat | null
  /** Avisos del directorio que usan (o son) esta pieza. */
  inCatalog: number
  history: Array<{ day: string; newUsd: number | null; usedUsd: number | null }>
  updatedAt: string
}

export interface ComputerPublicPreset {
  id: string
  label: string
  description: string
  parts: Array<{ role: ComputerPublicPartRole; label: string; slug: string; newUsd: number | null }>
  totalUsd: number | null
  missing: string[]
}

export interface ComputerPublicSourceRun {
  id: string
  label: string
  ok: boolean
  note: string
  lastOkAt: string | null
}

export interface ComputerPublicMeta {
  generatedAt: string
  freshDays: number
  usdUyu: number
  counts: {
    total: number
    computers: number
    parts: number
    facebook: number
    mercadolibre: number
    withValuation: number
    withNewTotal: number
    withUsedTotal: number
    heldForDetail?: number
    opportunities?: number
    detailRead: number
    /** Avisos con algún dato leído de una foto. */
    photoRead?: number
  }
  sources: ComputerPublicSourceRun[]
  partsPriced: number
  presets: ComputerPublicPreset[]
}

export interface ComputerPublicMetaDoc {
  key: string
  generatedAt: string
  meta: ComputerPublicMeta
}

// ---------------------------------------------------------------------------------------------
// El informe de precios de notebooks usadas: `computermetas`, `key: "uy-computadoras-notebooks"`.

/** Una celda del informe: una mediana con su muestra. Nunca se publica con menos de `minSample`. */
export interface ComputerPublicReportCell {
  id: string
  label: string
  n: number
  medianUsd: number
  p25Usd: number
  p75Usd: number
}

export interface ComputerPublicNotebookBudget {
  id: string
  label: string
  minUsd: number
  maxUsd: number | null
  n: number
  /** La RAM más común de la franja y qué parte la tiene. */
  ramGb: number | null
  ramShare: number | null
  /** Parte de los avisos que declara SSD / placa dedicada (sobre los que dicen algo). */
  ssdShare: number | null
  dedicatedShare: number
  /** Las familias de procesador y las líneas que más aparecen. */
  families: Array<{ label: string; n: number }>
  lines: Array<{ label: string; n: number }>
}

export interface ComputerPublicNotebookReport {
  generatedAt: string
  /** Avisos que entran al informe: notebooks sin falla declarada ni moneda deducida. */
  total: number
  minSample: number
  ladderSample: number
  headline: {
    medianUsd: number
    p25Usd: number
    p75Usd: number
    appleShare: number
    dedicatedShare: number
    under300Share: number
  }
  priceBands: Array<{ id: string; label: string; minUsd: number; maxUsd: number | null; n: number }>
  brands: ComputerPublicReportCell[]
  families: ComputerPublicReportCell[]
  /** Core i5 y Core i7 por generación. `id` como `core-i5-12`. */
  generations: Array<
    ComputerPublicReportCell & { family: string; generation: number; year: number | null }
  >
  /** MacBook Air y Pro por año (Intel) y por chip. `kind`: 'year' | 'chip'. */
  macLadder: Array<
    ComputerPublicReportCell & { line: string; step: string; kind: 'year' | 'chip'; order: number }
  >
  ram: Array<ComputerPublicReportCell & { gb: number }>
  gpus: ComputerPublicReportCell[]
  models: Array<ComputerPublicReportCell & { line: string }>
  /** La usada contra la nueva con el mismo procesador (mediana de ML). */
  usedVsNew: Array<{
    id: string
    label: string
    usedUsd: number
    usedN: number
    newUsd: number
    newN: number
    share: number
  }>
  budgets: ComputerPublicNotebookBudget[]
}
