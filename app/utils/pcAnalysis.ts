// Lo que dice `/analisis-computadoras-uruguay` con el documento que arma el job
// (`classes/computadoras/analysis.ts`, `PartsAnalysis`). Cada frase sale de sus cifras: si un dato
// no está, la frase no se escribe.
import { computerUsd } from './computadoras'
import type { FaqItem } from './faqAnswers'
import {
  PC_GPU_SUPPORTED_FROM,
  PC_ROLE_PLURAL,
  type PcBuild,
  type PcRole,
  type PcStatus,
} from './pcBuilder'
import type { PcImportRow } from './pcImport'

export interface PcSavingRow {
  slug: string
  role: PcRole
  label: string
  newUsd: number
  newN: number
  usedUsd: number
  usedN: number
  savingUsd: number
  savingPct: number
}
export interface PcValueRow {
  slug: string
  label: string
  score: number
  year: number | null
  vramGb: number | null
  newUsd: number | null
  newN: number
  usedUsd: number | null
  usedN: number
  /** Puntos de rendimiento por cada US$ 100. */
  newPer100: number | null
  usedPer100: number | null
  /** Hay otra nueva que rinde igual o más por mucho menos: su precio nuevo no se recomienda. */
  outpriced: boolean
}
export interface PcRoleTrend {
  role: PcRole
  state: 'new' | 'used'
  n: number
  pct: number
  points: Array<{ day: string; index: number }>
}
export interface PcTrendRow {
  slug: string
  role: PcRole
  label: string
  state: 'new' | 'used'
  fromUsd: number
  toUsd: number
  pct: number
}
export interface PcBudgetComparison {
  budgetUsd: number
  nuevo: PcBuild | null
  mixto: PcBuild | null
  armed: { n: number; medianUsd: number; medianScore: number; topScore: number } | null
}
export interface PcAnalysis {
  generatedAt: string
  minSample: number
  counts: { offers: number; stores: number; newOffers: number; usedOffers: number }
  savings: PcSavingRow[]
  savingsByRole: Array<{ role: PcRole; n: number; medianPct: number }>
  cpus: PcValueRow[]
  gpus: PcValueRow[]
  trend: {
    fromDay: string
    toDay: string
    days: number
    roles: PcRoleTrend[]
    parts: PcTrendRow[]
  } | null
  budgets: PcBudgetComparison[]
}
export interface PcAnalysisResponse {
  status: PcStatus
  analysis: PcAnalysis | null
  /** Qué pieza conviene traer de EE.UU.; vacío si no se leyeron los precios de allá. */
  abroad: PcImportRow[]
}

/** Por debajo de esto, una placa o un procesador es barato por punto pero no sirve para lo que se busca. */
export const PC_VALUE_FLOOR = Object.freeze({ gpu: 40, cpu: 50 })
/** Avisos detrás de un precio para nombrarlo en una frase. */
const NAMED_MIN = 5

export interface PcBestValue {
  slug: string
  label: string
  score: number
  state: 'new' | 'used'
  usd: number
  n: number
  per100: number
}

/** Alcanza el piso de rendimiento y, si es una placa, todavía recibe drivers para juegos. */
const recommendable = (row: PcValueRow, floor: number): boolean =>
  row.score >= floor &&
  !(row.slug.startsWith('gpu:') && row.year && row.year < PC_GPU_SUPPORTED_FROM)

export interface PcValueTableRow extends PcValueRow {
  /** Puntos por US$ 100 al mejor de sus dos precios. */
  per100: number | null
}

/**
 * La tabla entera de modelos: primero los recomendables, del que más rinde por dólar al que menos, y
 * después el resto. Ordenada sólo por puntos por dólar la encabeza un procesador de hace diez años.
 */
export const pcValueTable = (rows: readonly PcValueRow[], floor: number): PcValueTableRow[] =>
  rows
    .map(row => ({
      ...row,
      per100: Math.max(row.newPer100 ?? 0, row.usedPer100 ?? 0) || null,
    }))
    .sort(
      (a, b) =>
        Number(recommendable(b, floor)) - Number(recommendable(a, floor)) ||
        (b.per100 ?? 0) - (a.per100 ?? 0) ||
        b.score - a.score
    )

/**
 * Los precios que se pueden pagar hoy por cada modelo, del que más rinde por dólar al que menos. Una
 * placa que ya no recibe drivers para juegos queda en la tabla, pero no se recomienda en una frase.
 */
export function pcBestValues(
  rows: readonly PcValueRow[],
  floor: number,
  state?: 'new' | 'used'
): PcBestValue[] {
  return rows
    .filter(row => recommendable(row, floor))
    .flatMap(row => {
      const { slug, label, score } = row
      const out: PcBestValue[] = []
      if (state !== 'new' && row.usedUsd && row.usedPer100 && row.usedN >= NAMED_MIN)
        out.push({
          slug,
          label,
          score,
          state: 'used',
          usd: row.usedUsd,
          n: row.usedN,
          per100: row.usedPer100,
        })
      if (
        state !== 'used' &&
        row.newUsd &&
        row.newPer100 &&
        !row.outpriced &&
        row.newN >= NAMED_MIN
      )
        out.push({
          slug,
          label,
          score,
          state: 'new',
          usd: row.newUsd,
          n: row.newN,
          per100: row.newPer100,
        })
      return out
    })
    .sort((a, b) => b.per100 - a.per100 || b.score - a.score || a.slug.localeCompare(b.slug))
}

const listOf = (names: readonly string[]) =>
  names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} y ${names.at(-1)}`
const lower = (role: PcRole) => {
  const name = PC_ROLE_PLURAL[role]
  return name.charAt(0).toLowerCase() + name.slice(1)
}

/** Desde cuánto se ahorra para decir que un rubro conviene usado. */
const WORTH_USED_PCT = 20
/** Se gastan con el uso o, si fallan, rompen lo demás. */
const BETTER_NEW: readonly PcRole[] = ['psu', 'storage']

const MASCULINE: readonly PcRole[] = ['cpu', 'cooler', 'storage', 'case']

export interface PcFinding {
  id: string
  title: string
  text: string
}

export function pcFindings(analysis: PcAnalysis): PcFinding[] {
  const out: PcFinding[] = []
  const cheaper = analysis.savingsByRole.filter(row => row.medianPct >= WORTH_USED_PCT)
  const worth = cheaper.filter(row => !BETTER_NEW.includes(row.role))
  const risky = cheaper.filter(row => BETTER_NEW.includes(row.role))
  const rest = analysis.savingsByRole.filter(row => row.medianPct < WORTH_USED_PCT)
  if (worth.length)
    out.push({
      id: 'usado',
      title: `Donde más se ahorra comprando usado: ${lower(worth[0]!.role)}`,
      text: [
        `Usadas piden menos que la misma pieza nueva: ${listOf(
          worth.map(row => `${lower(row.role)} ${row.medianPct} %`)
        )}.`,
        risky.length &&
          `En ${listOf(risky.map(row => lower(row.role)))} también, pero ahí conviene nuevo: son las que se gastan o pueden romper lo demás.`,
        rest.length &&
          `En ${listOf(rest.map(row => lower(row.role)))} la diferencia es chica y se pierde la garantía.`,
      ]
        .filter(Boolean)
        .join(' '),
    })
  const gpu = pcBestValues(analysis.gpus, PC_VALUE_FLOOR.gpu)
  if (gpu[0]) {
    const next = gpu.find(row => row.slug !== gpu[0]!.slug)
    out.push({
      id: 'placa',
      title: `La placa que más rinde por dólar: ${gpu[0].label}`,
      text: `${gpu[0].state === 'used' ? 'Usada' : 'Nueva'} se pide ${computerUsd(gpu[0].usd)} (${gpu[0].n} avisos)${
        next
          ? `; la sigue la ${next.label}, ${next.state === 'used' ? 'usada' : 'nueva'} a ${computerUsd(next.usd)}`
          : ''
      }. Sólo contamos las que llegan al nivel de una RTX 2060 y todavía reciben drivers para juegos.`,
    })
  }
  const cpu = pcBestValues(analysis.cpus, PC_VALUE_FLOOR.cpu, 'new')[0]
  if (cpu)
    out.push({
      id: 'procesador',
      title: `El procesador nuevo que más rinde por dólar: ${cpu.label}`,
      text: `Sale ${computerUsd(cpu.usd)} (${cpu.n} ofertas). Contamos desde el nivel de un Ryzen 5 3600.`,
    })
  const pairs = analysis.budgets.filter(row => row.mixto && row.armed)
  // Desde el primer presupuesto en que armarla gana y no vuelve a perder.
  const lost = pairs.findLastIndex(row => row.mixto!.score <= row.armed!.medianScore)
  const from = pairs[lost + 1]
  if (pairs.length) {
    const biggest = pairs.reduce((best, row) =>
      row.mixto!.score - row.armed!.medianScore > best.mixto!.score - best.armed!.medianScore
        ? row
        : best
    )
    out.push({
      id: 'armar',
      title: from
        ? `Armarla rinde más que comprarla armada desde ${computerUsd(from.budgetUsd)}`
        : 'Comprarla armada y usada rinde lo mismo o más',
      text: from
        ? `Con ${computerUsd(biggest.budgetUsd)}, juntando piezas nuevas y usadas se llega a ${biggest.mixto!.score} puntos; las PC usadas que se venden armadas por esa plata tienen ${biggest.armed!.medianScore} en el medio (${biggest.armed!.n} avisos).`
        : `Con ${computerUsd(pairs.at(-1)!.budgetUsd)}, la PC usada del medio iguala o supera a la que podrías armar.`,
    })
  }
  if (analysis.trend) {
    const moves = analysis.trend.roles
    const flat = moves.length > 0 && moves.every(row => Math.abs(row.pct) <= 3)
    const top = [...moves].sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct))[0]
    if (top)
      out.push({
        id: 'precios',
        title: flat
          ? `Los precios casi no se movieron en ${analysis.trend.days} días`
          : `Lo que más se movió en ${analysis.trend.days} días: ${lower(top.role)} ${top.state === 'new' ? 'nuev' : 'usad'}${MASCULINE.includes(top.role) ? 'os' : 'as'}`,
        text: flat
          ? 'Ningún rubro cambió más de un 3 %. Esperar un mes no te habría ahorrado plata; encontrar un aviso por debajo de la mediana, sí.'
          : `${top.pct > 0 ? 'Subieron' : 'Bajaron'} ${Math.abs(top.pct)} %, comparando las mismas ${top.n} piezas al principio y al final.`,
      })
  }
  return out
}

/** «+3 %», «−12 %», «sin cambio»: con el signo menos de verdad. */
export const pcPct = (value: number): string =>
  value === 0 ? 'sin cambio' : `${value > 0 ? '+' : '−'}${Math.abs(value)} %`

/** Las tablas abren con lo que hoy se puede comprar bien; el resto se ve completo a pedido. */
export const pcSavingsSplit = (rows: readonly PcSavingRow[]) => ({
  cheaper: rows.filter(row => row.savingPct > 0),
  dearer: rows.filter(row => row.savingPct <= 0),
})

export function pcAnalysisFaq(analysis: PcAnalysis | null): FaqItem[] {
  const used = analysis && pcBestValues(analysis.gpus, PC_VALUE_FLOOR.gpu, 'used')[0]
  const fresh = analysis && pcBestValues(analysis.gpus, PC_VALUE_FLOOR.gpu, 'new')[0]
  return [
    {
      id: 'armar-o-comprar',
      question: '¿Conviene armar una PC o comprarla armada?',
      answer:
        'Depende de cuánto tengas. La tabla de esta página compara, para cada presupuesto, el mejor armado con piezas publicadas hoy contra las PC usadas que se venden enteras por la misma plata. Armarla suele rendir más y te deja elegir la fuente y el disco; la armada te ahorra el trabajo y ya la podés ver andando.',
    },
    {
      id: 'placa-usada',
      question: '¿Conviene comprar una placa de video usada?',
      answer: `Es donde más plata se juega.${
        used && fresh
          ? ` Hoy, usada, la que más rinde por dólar es la ${used.label} a ${computerUsd(used.usd)}; nueva, la ${fresh.label} a ${computerUsd(fresh.usd)}.`
          : ''
      } Antes de pagar pedí verla andar con un juego o una prueba de esfuerzo durante diez minutos: si se apaga, hace rayas o los ventiladores hacen ruido, no la lleves.`,
    },
    {
      id: 'que-no-usado',
      question: '¿Qué piezas no conviene comprar usadas?',
      answer:
        'La fuente, porque si falla puede romper lo demás, y el disco, porque se gasta con el uso y ahí van tus archivos. Si comprás un SSD usado, pedí una captura de CrystalDiskInfo con el porcentaje de vida.',
    },
    {
      id: 'indice',
      question: '¿Qué es el índice de rendimiento?',
      answer:
        'Un número propio de 1 a 100 para ordenar procesadores y placas según su generación y su gama. Sirve para comparar dos opciones entre sí, no para saber cuántos cuadros por segundo vas a tener en un juego.',
    },
  ]
}
