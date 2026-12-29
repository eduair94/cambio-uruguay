// «¿Hay otra mejor por la misma plata?» para una pieza de PC: contra una pieza y un precio, los avisos
// de hoy que cuestan lo mismo o menos y rinden (o traen) claramente más, sea del modelo o la marca que
// sea. Lo usan la lista de modelos, la página de cada modelo y la tarjeta del directorio.
//
// Entrega datos y no frases: el texto lo escriben los componentes `pc/Better*.vue`, que se traducen.
//
// Módulo PURO: sin Vue ni Nuxt.
import {
  PC_GPU_SUPPORTED_FROM,
  pcPublicOffer,
  type PcDriveType,
  type PcOffer,
  type PcOfferFacts,
  type PcRole,
  type PcStatus,
  type PcStoredOffer,
} from './pcBuilder'
import {
  pcAgreed,
  pcModelKey,
  pcModelLabel,
  pcModelName,
  pcModelPath,
  pcScoredRole,
  pcUsable,
  type PcModelRow,
} from './pcModels'

/** Mother, cooler y gabinete se eligen por lo que entra y por gusto: ninguno es «mejor» que otro. */
const BETTER_ROLES: ReadonlySet<PcRole> = new Set(['cpu', 'gpu', 'ram', 'storage', 'psu'])
export const pcComparable = (role: PcRole): boolean => BETTER_ROLES.has(role)

/** «Lo mismo»: hasta un 2 % más. La diferencia siempre se muestra. */
const SAME_PRICE = 1.02
/** «Con un poco más de plata». */
const STRETCH_PRICE = 1.15
/** Desde cuánta ganancia se la llama mejor: menos queda dentro del error de una estimación. */
const CLEAR_POINTS = 3
const CLEAR_RATIO = { gpu: 1.1, cpu: 1.15 } as const
/** Entre una placa de oficina y una de juegos el índice dice «muchísimo», no cuántas veces. */
const MUCH_RATIO = 5
/** Rinde parecido: vale la pena decirlo sólo si además cuesta bastante menos. */
const CHEAPER_SHARE = 0.9

export type PcGain =
  | { kind: 'percent'; amount: number }
  | { kind: 'double' }
  | { kind: 'times'; amount: number }
  | { kind: 'much' }
  | { kind: 'same' }
  /** La que se mira usada, sin uso. `exact`: el mismo modelo; si no, el mismo tipo y la misma capacidad. */
  | { kind: 'new'; exact: boolean }
  | { kind: 'gb'; amount: number; from: number }
  /** Más rápido; `gb` si además trae más lugar. */
  | { kind: 'drive'; to: 'ssd' | 'nvme'; from: 'hdd' | 'ssd'; gb: number | null }
  | { kind: 'watts'; amount: number; from: number }

/** Lo que se pierde o hay que revisar al cambiar de pieza. */
export type PcWatch =
  | { id: 'normal'; usd: number }
  | { id: 'vram'; gb: number; from: number }
  /** La que se mira se vende con distinta memoria, y ésta trae menos que la más grande. */
  | { id: 'vram-base'; gb: number; name: string; sizes: number[] }
  | { id: 'vram-ask'; sizes: number[] }
  /** `cable`: la que se mira puede ir sin cable de alimentación, y ésta no. */
  | { id: 'psu'; watts: number; cable: boolean }
  | { id: 'dlss' }
  | { id: 'socket'; socket: string; from: string; ddr5: boolean }
  /** El mismo zócalo y ninguna mother en común (un i5-7400 y un i3-8100). */
  | { id: 'board' }
  | { id: 'chipset' }
  | { id: 'bios' }
  | { id: 'old'; year: number }
  | { id: 'graphics' }
  | { id: 'graphics-less' }
  | { id: 'cooler' }
  | { id: 'm2' }
  /** Los dos son NVMe: el título casi nunca dice de qué generación. */
  | { id: 'speed' }

/** Por qué está en la lista. */
export type PcPickTag = 'top' | 'fits' | 'cheapest' | 'new' | 'same' | 'used' | 'stretch'

export interface PcBetterPick {
  tag: PcPickTag
  offer: PcOffer
  /** La página de su modelo. */
  path: string | null
  name: string
  gain: PcGain
  /** Lo que cuesta de más (o de menos, negativo) que la que se está mirando. */
  diffUsd: number
  watch: PcWatch[]
}

export interface PcBetterBase {
  key: string
  role: PcRole
  label: string
  name: string
  condition: 'new' | 'used'
  priceUsd: number
  score: number | null
  facts: PcOfferFacts
  /** Tiene la caché extra para juegos, que el índice no mide. */
  x3d: boolean
}

export interface PcBetterAnswer {
  base: PcBetterBase
  /** Del mismo estado o mejor, por lo mismo o menos. */
  picks: PcBetterPick[]
  /** Usadas que rinden más, cuando la que se mira es nueva. */
  used: PcBetterPick[]
  /** Sin nada mejor por esa plata: lo que se consigue con un poco más. */
  stretch: PcBetterPick | null
  /**
   * El mismo modelo en el mismo estado, más barato que el precio que se está mirando. Si se vende con
   * distinta memoria es el de más memoria que cueste menos: su nombre la dice.
   */
  cheaper: PcOffer | null
}

export interface PcBetterResponse {
  status: PcStatus
  answer: PcBetterAnswer | null
}

/** La tarjeta de un aviso dice sólo esto: el resto está en la página de ese modelo. */
export interface PcBetterHint {
  path: string
  name: string
  condition: 'new' | 'used'
  priceUsd: number
  gain: PcGain
  /** Lo que no se puede callar en una línea: otra mother, menos memoria, un cable o menos velocidad. */
  but: 'board' | 'vram' | 'cable' | 'speed' | null
}

const isX3d = (label: string) => /\dX3D\b/i.test(label)
/** Una placa de estación de trabajo se compra por sus drivers: el índice de juegos no la describe. */
const isWorkstation = (key: string) => /^gpu:(?:quadro|firepro|rtx-a\d|radeon-pro)/.test(key)

/** Las que se alimentan del slot: pasar a cualquier otra pide un cable de la fuente. */
const SLOT_POWERED =
  /^gpu:(?:gt-\d+|gtx-(?:650|750|1050|1630|1650)|gtx-(?:750|1050)-ti|rx-(?:460|550|560|640|6400)|arc-a310|radeon-r7-2\d+|radeon-[4-7][3-6]\d0)$/

/** La RTX 3050 de 6 GB va sin cable y la de 8 GB no: sin saber cuál es, se avisa. */
const slotBase = (key: string, gb: number | null | undefined) =>
  SLOT_POWERED.test(key) || (key === 'gpu:rtx-3050' && gb !== 8)
const slotOffer = (key: string, gb: number | null | undefined) =>
  SLOT_POWERED.test(key) || (key === 'gpu:rtx-3050' && gb === 6)

const INTEL_CORE = [14, 17, 19, 21, 22, 23, 24, 25, 26, 26, 32, 36, 38, 39]
const RYZEN_CORE: Readonly<Record<string, number>> = {
  1: 20,
  2: 22,
  3: 26,
  4: 25,
  5: 33,
  7: 39,
  8: 36,
  9: 44,
}
/**
 * Cuánto rinde UN núcleo, por generación y a grandes rasgos. El índice mide todos juntos, y uno viejo
 * con más núcleos no es mejor compra que uno nuevo con menos: el Ryzen 5 4500 le gana en el índice al
 * i3-12100F, que en juegos rinde un 20 % más. Null: no se sabe.
 */
export function pcCoreSpeed(key: string): number | null {
  const slug = key.replace(/^cpu:/, '')
  const intel = /^i[3579]-(\d{3,5})/.exec(slug)?.[1]
  if (intel) {
    const generation = intel.length === 3 ? 1 : Number(intel.slice(0, -3))
    return INTEL_CORE[generation - 1] ?? null
  }
  if (/^ultra-\d-2/.test(slug)) return 43
  const ryzen = /^ryzen-\d-(\d{4})(.*)$/.exec(slug)
  if (!ryzen) return null
  const [, model = '', suffix = ''] = ryzen
  const series = model.charAt(0)
  // Los G de la serie 3000 son de la generación anterior, y los de la 5000 tienen la mitad de la caché.
  if (series === '3' && suffix.startsWith('g')) return 22
  if (
    series === '5' &&
    (suffix.startsWith('g') || model === '5500' || (model === '5700' && !suffix))
  )
    return 30
  return RYZEN_CORE[series] ?? null
}
/** Con núcleos más lentos que esto no se la llama mejor, tenga los que tenga. */
const CORE_SHARE = 0.85

/** Cuánto rinde una contra otra: el índice es la raíz del rendimiento (`performance.ts`). */
export const pcRatio = (score: number, base: number): number => (score / base) ** 2

function scoredGain(role: 'cpu' | 'gpu', score: number, base: number): PcGain | null {
  const ratio = pcRatio(score, base)
  if (score < base) return null
  if (score < base + CLEAR_POINTS || ratio < CLEAR_RATIO[role]) return { kind: 'same' }
  if (ratio >= MUCH_RATIO) return { kind: 'much' }
  if (ratio >= 2.75) return { kind: 'times', amount: Math.round(ratio) }
  if (ratio >= 1.9) return { kind: 'double' }
  return { kind: 'percent', amount: Math.round((ratio - 1) * 20) * 5 }
}

const DRIVE_RANK: Partial<Record<PcDriveType, number>> = { hdd: 0, ssd: 1, nvme: 2 }
/** Un disco de 480 GB y uno de 512 son el mismo tamaño comercial. */
const biggerGb = (gb: number, base: number) => gb >= base * 1.2
const enoughGb = (gb: number, base: number) => gb >= base * 0.9

/** Qué gana la candidata; null si no es mejor ni igual, o si no se pueden comparar. */
function gainOf(base: PcBetterBase, offer: PcOffer): PcGain | null {
  const { facts } = offer
  if (base.role === 'cpu' || base.role === 'gpu') {
    if (!base.score || !offer.score) return null
    if (base.role === 'gpu') {
      if (isWorkstation(offer.slug) || isWorkstation(base.key)) return null
      const [year, from] = [facts.year ?? 0, base.facts.year ?? 0]
      // Una que ya no recibe drivers no es mejor que una que sí, por más que rinda.
      if (year < PC_GPU_SUPPORTED_FROM && from >= PC_GPU_SUPPORTED_FROM) return null
    } else {
      if (base.x3d && !isX3d(offer.label)) return null
      const [core, from] = [pcCoreSpeed(offer.slug), pcCoreSpeed(base.key)]
      if (!core || (from && core < from * CORE_SHARE)) return null
    }
    return scoredGain(base.role, offer.score, base.score)
  }
  if (base.role === 'ram') {
    const [gb, from] = [facts.gb, base.facts.gb]
    if (!gb || !from || !facts.ramType || facts.ramType !== base.facts.ramType) return null
    if (!!facts.sodimm !== !!base.facts.sodimm || gb <= from) return null
    return { kind: 'gb', amount: gb, from }
  }
  if (base.role === 'storage') {
    const [gb, from] = [facts.gb, base.facts.gb]
    const rank = DRIVE_RANK[facts.driveType ?? 'unknown']
    const fromRank = DRIVE_RANK[base.facts.driveType ?? 'unknown']
    if (!gb || !from || rank === undefined || fromRank === undefined) return null
    if (rank < fromRank || !enoughGb(gb, from)) return null
    const more = biggerGb(gb, from)
    if (rank > fromRank)
      return {
        kind: 'drive',
        to: facts.driveType as 'ssd' | 'nvme',
        from: base.facts.driveType as 'hdd' | 'ssd',
        gb: more ? gb : null,
      }
    return more ? { kind: 'gb', amount: gb, from } : null
  }
  if (base.role === 'psu') {
    const [watts, from] = [facts.watts, base.facts.watts]
    // Una fuente de más watts sin certificar no es mejor: es la pieza que protege a las demás.
    if (!watts || !from || watts < from * 1.1 || !facts.certified) return null
    return { kind: 'watts', amount: watts, from }
  }
  return null
}

const chipsetsOf = (facts: PcOfferFacts) => [
  ...(facts.chipsets ?? []),
  ...(facts.biosChipsets ?? []),
]
/** ¿Entra en cualquier mother en la que entra la otra? */
function fitsSameBoard(base: PcOfferFacts, facts: PcOfferFacts): boolean {
  if (!base.socket || base.socket !== facts.socket) return false
  const known = chipsetsOf(facts)
  const boards = chipsetsOf(base)
  return boards.length > 0 && boards.every(chipset => known.includes(chipset))
}

/** Mismo zócalo y ninguna mother que sirva para los dos. */
function noSharedBoard(base: PcOfferFacts, facts: PcOfferFacts): boolean {
  const [known, boards] = [chipsetsOf(facts), chipsetsOf(base)]
  return known.length > 0 && boards.length > 0 && !boards.some(chipset => known.includes(chipset))
}

/** Las memorias con que se vende cada modelo de placa, según los avisos que lo dicen. */
function vramSizes(offers: readonly PcStoredOffer[]): Map<string, Set<number>> {
  const sizes = new Map<string, Set<number>>()
  for (const offer of offers)
    if (offer.role === 'gpu' && offer.facts.vramGb) {
      const key = pcModelKey(offer)
      sizes.set(key, (sizes.get(key) ?? new Set()).add(offer.facts.vramGb))
    }
  return sizes
}

/** «SSD M.2 128 GB» puede ser SATA: sin nada que diga que es NVMe no se lo recomienda como tal. */
const NVME_WORDS = /nvme|\bnve\b|pci|pcle|\bgen ?[345]|\bnv\d|\bsn ?\d{3}/i
const maybeSata = ({ facts, title }: PcStoredOffer) =>
  facts.driveType === 'nvme' && !NVME_WORDS.test(title)

/** El aviso usable más barato de cada pieza y estado, y las memorias de cada placa. */
export interface PcBetterPool {
  cheapest: PcStoredOffer[]
  vram: Map<string, Set<number>>
}
const pools = new WeakMap<readonly PcStoredOffer[], PcBetterPool>()
export function pcBetterPool(offers: readonly PcStoredOffer[]): PcBetterPool {
  const known = pools.get(offers)
  if (known) return known
  const best = new Map<string, PcStoredOffer>()
  for (const offer of offers) {
    // Sin mediana de su mismo estado no hay contra qué saber si ese precio es de verdad.
    if (!pcComparable(offer.role) || !pcUsable(offer) || !offer.medianUsd) continue
    if (maybeSata(offer)) continue
    const key = `${offer.slug}|${offer.condition}|${offer.facts.certified ? 1 : 0}`
    const row = best.get(key)
    if (!row || offer.priceUsd < row.priceUsd) best.set(key, offer)
  }
  const pool = { cheapest: [...best.values()], vram: vramSizes(offers) }
  pools.set(offers, pool)
  return pool
}

const sizesOf = (pool: PcBetterPool, key: string): number[] =>
  [...(pool.vram.get(key) ?? [])].sort((a, b) => a - b)
const vramOf = (pool: PcBetterPool, offer: Pick<PcOffer, 'role' | 'slug' | 'facts'>) =>
  offer.facts.vramGb ?? pcAgreed(pool.vram.get(pcModelKey(offer)) ?? [])

function watchOf(
  pool: PcBetterPool,
  base: PcBetterBase,
  offer: PcStoredOffer,
  limitUsd: number
): PcWatch[] {
  const out: PcWatch[] = []
  const { facts } = offer
  if (offer.medianUsd && offer.medianUsd > limitUsd * 1.05)
    out.push({ id: 'normal', usd: offer.medianUsd })
  if (base.role === 'gpu') {
    const gb = vramOf(pool, offer)
    const from = base.facts.vramGb
    if (!gb) {
      const sizes = sizesOf(pool, pcModelKey(offer))
      if (sizes.length > 1) out.push({ id: 'vram-ask', sizes })
    } else if (from) {
      if (gb < from) out.push({ id: 'vram', gb, from })
    } else {
      const sizes = sizesOf(pool, base.key)
      if (sizes.length > 1 && gb < sizes.at(-1)!)
        out.push({ id: 'vram-base', gb, name: base.name, sizes })
    }
    const cable = slotBase(base.key, from) && !slotOffer(pcModelKey(offer), gb)
    if (facts.needsWatts && (cable || facts.needsWatts > (base.facts.needsWatts ?? 0)))
      out.push({ id: 'psu', watts: facts.needsWatts, cable })
    if (base.condition === 'new' && facts.year && facts.year < PC_GPU_SUPPORTED_FROM)
      out.push({ id: 'old', year: facts.year })
    if (base.key.startsWith('gpu:rtx-') && !offer.slug.startsWith('gpu:rtx-'))
      out.push({ id: 'dlss' })
  }
  if (base.role === 'cpu') {
    if (facts.socket && base.facts.socket && facts.socket !== base.facts.socket)
      out.push({
        id: 'socket',
        socket: facts.socket,
        from: base.facts.socket,
        ddr5: ['AM5', 'LGA1851'].includes(facts.socket),
      })
    else if (noSharedBoard(base.facts, facts)) out.push({ id: 'board' })
    else if (!fitsSameBoard(base.facts, facts)) out.push({ id: 'chipset' })
    else if (chipsetsOf(base.facts).some(chipset => facts.biosChipsets?.includes(chipset)))
      out.push({ id: 'bios' })
    if (base.facts.graphics != null) {
      if (facts.graphics == null) out.push({ id: 'graphics' })
      else if (pcRatio(facts.graphics, base.facts.graphics) < 0.5) out.push({ id: 'graphics-less' })
    }
    if (!facts.coolerIncluded && base.facts.coolerIncluded) out.push({ id: 'cooler' })
  }
  if (base.role === 'storage') {
    if (facts.driveType === 'nvme' && base.facts.driveType === 'nvme') out.push({ id: 'speed' })
    else if (facts.driveType === 'nvme') out.push({ id: 'm2' })
    else if (/\bm\.? ?2\b|ngff/i.test(offer.title)) out.push({ id: 'm2' })
  }
  return out
}

/**
 * ¿Vale como «la que mirás, más barata»? Una de menos memoria o un disco más chico no; una fuente, sólo
 * certificada: de la que se está mirando no se sabe.
 */
function sameThing(pool: PcBetterPool, base: PcBetterBase, offer: PcStoredOffer): boolean {
  if (base.role === 'gpu') {
    const gb = vramOf(pool, offer)
    if (base.facts.vramGb) return gb === base.facts.vramGb
    return !!gb || sizesOf(pool, base.key).length < 2
  }
  if (base.role === 'storage') return enoughGb(offer.facts.gb ?? 0, base.facts.gb ?? 0)
  return base.role !== 'psu' || !!offer.facts.certified
}

/** Por rendir parecido nadie cambia la mother ni se queda sin imagen: ahí no hay ahorro. */
const swaps = (base: PcBetterBase, { facts }: PcStoredOffer): boolean =>
  base.role !== 'cpu' ||
  (!!facts.socket &&
    facts.socket === base.facts.socket &&
    !noSharedBoard(base.facts, facts) &&
    (facts.graphics != null || base.facts.graphics == null))

/** Cuánto vale la candidata, para elegir «la que más»: el índice, los GB o los watts. */
function worthOf(offer: PcOffer): number {
  const { facts } = offer
  if (pcScoredRole(offer.role)) return offer.score ?? 0
  if (offer.role === 'storage')
    return (DRIVE_RANK[facts.driveType ?? 'unknown'] ?? 0) * 1e6 + (facts.gb ?? 0)
  if (offer.role === 'psu') return (facts.certified ? 1e5 : 0) + (facts.watts ?? 0)
  return facts.gb ?? 0
}

export function pcBetterThan(pool: PcBetterPool, base: PcBetterBase): PcBetterAnswer {
  const limit = base.priceUsd * SAME_PRICE
  interface Candidate {
    offer: PcStoredOffer
    gain: PcGain
  }
  const all: Candidate[] = []
  const same: PcStoredOffer[] = []
  const unused: PcStoredOffer[] = []
  for (const offer of pool.cheapest) {
    if (offer.role !== base.role || offer.priceUsd > base.priceUsd * STRETCH_PRICE) continue
    if (pcModelKey(offer) === base.key) {
      if (
        offer.condition === base.condition &&
        offer.priceUsd < base.priceUsd * 0.97 &&
        sameThing(pool, base, offer)
      )
        same.push(offer)
      if (
        base.condition === 'used' &&
        offer.condition === 'new' &&
        offer.priceUsd <= limit &&
        sameThing(pool, base, offer)
      )
        unused.push(offer)
      continue
    }
    const gain = gainOf(base, offer)
    if (gain) all.push({ offer, gain })
  }
  // Si se vende con distinta memoria, primero la de más: nadie pierde al cambiar.
  const moreMemory = (a: PcStoredOffer, b: PcStoredOffer) =>
    (vramOf(pool, b) ?? 0) - (vramOf(pool, a) ?? 0) || a.priceUsd - b.priceUsd
  same.sort(moreMemory)
  unused.sort(moreMemory)
  const cheapestFirst = (a: Candidate, b: Candidate) =>
    a.offer.priceUsd - b.offer.priceUsd || worthOf(b.offer) - worthOf(a.offer)
  const bestFirst = (a: Candidate, b: Candidate) =>
    worthOf(b.offer) - worthOf(a.offer) || a.offer.priceUsd - b.offer.priceUsd
  const pick = ({ offer, gain }: Candidate, tag: PcPickTag): PcBetterPick => ({
    tag,
    offer: pcPublicOffer(offer),
    path: pcModelPath(pcModelKey(offer)),
    name: pcModelName(offer),
    gain,
    diffUsd: Math.round(offer.priceUsd - base.priceUsd),
    watch: watchOf(pool, base, offer, limit),
  })

  const sameState = all.filter(row => base.condition === 'used' || row.offer.condition === 'new')
  const affordable = (rows: Candidate[]) => rows.filter(row => row.offer.priceUsd <= limit)
  const clear = (rows: Candidate[]) => rows.filter(row => row.gain.kind !== 'same')

  const picks: PcBetterPick[] = []
  const add = (row: Candidate | undefined, tag: PcPickTag) => {
    if (row && !picks.some(item => item.offer.id === row.offer.id)) picks.push(pick(row, tag))
  }
  const better = clear(affordable(sameState))
  add([...better].sort(bestFirst)[0], 'top')
  if (base.role === 'cpu')
    add(better.filter(row => fitsSameBoard(base.facts, row.offer.facts)).sort(bestFirst)[0], 'fits')
  add([...better].sort(cheapestFirst)[0], 'cheapest')
  // La misma sin uso, por lo que piden por la usada.
  if (unused[0])
    add({ offer: unused[0], gain: { kind: 'new', exact: pcScoredRole(base.role) } }, 'new')
  if (!picks.length)
    add(
      sameState
        .filter(
          row =>
            row.gain.kind === 'same' &&
            row.offer.priceUsd <= base.priceUsd * CHEAPER_SHARE &&
            swaps(base, row.offer)
        )
        .sort(cheapestFirst)[0],
      'same'
    )

  // Una usada interesa si rinde más que lo mejor que se consigue nueva por esa plata.
  const bestNew = better.length ? Math.max(...better.map(row => worthOf(row.offer))) : 0
  const used =
    base.condition === 'new'
      ? clear(affordable(all.filter(row => row.offer.condition === 'used')))
          .filter(row => worthOf(row.offer) > bestNew)
          .sort(bestFirst)
          .slice(0, 1)
          .map(row => pick(row, 'used'))
      : []
  const stretch = picks.some(({ gain }) => gain.kind !== 'same')
    ? null
    : clear(sameState.filter(row => row.offer.priceUsd > limit)).sort(bestFirst)[0]
  return {
    base,
    picks,
    used,
    stretch: stretch ? pick(stretch, 'stretch') : null,
    cheaper: same[0] ? pcPublicOffer(same[0]) : null,
  }
}

/** Marketplace guarda todo como usado, y algunos avisos son de una nueva. */
const saysUnused = (title: string) =>
  /(?<!(?:como|casi|semi)[ -]?)\b(?:nuev[oa]s?|sellad[oa]s?|sin uso)\b/i.test(title)

/** Una oferta como punto de partida: la tarjeta del directorio. */
export function pcBetterForOffer(pool: PcBetterPool, offer: PcOffer): PcBetterHint | null {
  if (!pcComparable(offer.role) || !pcUsable(offer)) return null
  const { picks } = pcBetterThan(pool, {
    key: pcModelKey(offer),
    role: offer.role,
    label: offer.label,
    name: pcModelName(offer),
    condition: offer.condition,
    priceUsd: offer.priceUsd,
    score: offer.score,
    facts: { ...offer.facts, vramGb: vramOf(pool, offer) },
    x3d: isX3d(offer.label),
  })
  const says = (pick: PcBetterPick, ...ids: PcWatch['id'][]) =>
    pick.watch.some(item => ids.includes(item.id))
  // En una línea no entra «y además necesitás una placa de video»: ésa no se ofrece.
  const whole = picks.filter(
    pick =>
      !says(pick, 'graphics', 'graphics-less') &&
      !(pick.gain.kind === 'new' && saysUnused(offer.title))
  )
  // Al que ya tiene la mother le sirve la que entra; si no hay, la que más rinde.
  const found = whole.find(pick => pick.tag === 'fits') ?? whole[0]
  if (!found?.path || found.gain.kind === 'same') return null
  const { path, name, gain } = found
  const own = vramOf(pool, offer) ?? 0
  const mayLoseMemory = found.watch.some(item => item.id === 'vram-ask' && item.sizes[0]! < own)
  return {
    path,
    name,
    gain,
    condition: found.offer.condition,
    priceUsd: found.offer.priceUsd,
    but: says(found, 'socket', 'board')
      ? 'board'
      : says(found, 'vram', 'vram-base') || mayLoseMemory
        ? 'vram'
        : found.watch.some(item => item.id === 'psu' && item.cable)
          ? 'cable'
          : says(found, 'speed')
            ? 'speed'
            : null,
  }
}

const nearestTo = (usd: number, offers: readonly PcStoredOffer[]): PcStoredOffer =>
  offers.reduce((best, offer) =>
    Math.abs(offer.priceUsd - usd) < Math.abs(best.priceUsd - usd) ? offer : best
  )

/**
 * Un modelo como punto de partida, al precio que se diga o al más barato de los que cierran.
 * Null: no hay de ese estado, o falta un precio del que partir.
 */
export function pcBetterForModel(
  pool: PcBetterPool,
  offers: readonly PcStoredOffer[],
  condition: 'new' | 'used',
  priceUsd: number | null = null
): PcBetterAnswer | null {
  const first = offers[0]
  if (!first || !pcComparable(first.role)) return null
  const own = offers.filter(offer => offer.condition === condition && pcUsable(offer))
  const price = priceUsd ?? (own.length ? Math.min(...own.map(offer => offer.priceUsd)) : null)
  if (!price) return null
  const key = pcModelKey(first)
  // Los datos del modelo, no los de un aviso: lo que no todos dicen igual no se afirma.
  const facts: PcOfferFacts = {
    ...first.facts,
    vramGb: pcAgreed(offers.map(offer => offer.facts.vramGb)),
    certified: false,
    coolerIncluded: offers.some(offer => offer.facts.coolerIncluded),
    // «4 TB o más» junta discos de 4 a 16 TB: se mira el que se vende a ese precio.
    ...(first.role === 'storage' && { gb: nearestTo(price, own.length ? own : offers).facts.gb }),
  }
  return pcBetterThan(pool, {
    key,
    role: first.role,
    label: pcModelLabel(first),
    name: pcModelName(first),
    condition,
    priceUsd: price,
    score: first.score,
    facts,
    x3d: isX3d(first.label),
  })
}

/** El estado con que abre el comparador: el que más se vende de los que tienen precio. */
export const pcMainState = (row: Pick<PcModelRow, 'new' | 'used'>): 'new' | 'used' =>
  row.new.fromUsd === null
    ? row.used.fromUsd === null && row.new.count >= row.used.count
      ? 'new'
      : 'used'
    : row.used.fromUsd !== null && row.used.count > row.new.count
      ? 'used'
      : 'new'
