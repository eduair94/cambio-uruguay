/**
 * ¿Esta computadora corre este juego? Los requisitos los publica el juego (Steam o la página de su
 * editor) y los guarda `sync_pc_games.ts` ya llevados al índice de rendimiento del directorio, así
 * que acá sólo se comparan números de la misma escala.
 *
 * Es una estimación según lo que declara el aviso: nunca dice cuadros por segundo, y un dato que el
 * aviso no trae es «no se sabe», no «no corre». La regla vive dos veces a propósito, como veredicto
 * (`pcNeedChecks`) y como filtro de Mongo (`pcNeedMatch`); `pcGames.test.ts` las coteja.
 */
import type { ComputerPublicListing } from './computadorasPublic'

/** Un requisito comparable. `null` = la ficha del juego no lo dice de un modo comparable. */
export interface PcGameNeed {
  /** Índices 1–100, la misma escala que `performance.cpu` y `performance.gpu`. */
  cpu: number | null
  gpu: number | null
  vramGb: number | null
  ramGb: number | null
  storageGb: number | null
  rt: boolean
  cpuText: string | null
  gpuText: string | null
}

/** Espejo de lo público de `PcGameDoc` (classes/pcgames/types.ts). */
export interface PcGame {
  slug: string
  name: string
  source: 'steam' | 'oficial'
  url: string
  image: string | null
  year: number | null
  rank: number
  min: PcGameNeed | null
  rec: PcGameNeed | null
  readAt: string
}

export type PcGamePart = 'cpu' | 'gpu' | 'vram' | 'ram' | 'rt' | 'mac'
export type PcGameLevel = 'rec' | 'min'
/** `rec`/`min`: llega a ese requisito. `unknown`: falta un dato del aviso para saberlo. */
export type PcGameState = PcGameLevel | 'no' | 'unknown'

export interface PcGameVerdict {
  state: PcGameState
  /** Las piezas que no llegan (`no`) o que el aviso no aclara (`unknown`) para el mínimo. */
  parts: PcGamePart[]
  /** Con el mínimo cumplido: lo que no llega a lo recomendado. */
  short: PcGamePart[]
  /** `short` no es lo que no llega sino lo que el aviso no aclara. */
  unsure?: boolean
  /** Lo que el juego no escribe de un modo comparable («6 núcleos a 3,5 GHz»): no se miró. */
  uncompared: PcGamePart[]
}

export interface PcGameItem extends PcGame {
  verdict?: PcGameVerdict
}

export interface PcGamesResponse {
  status: 'ok' | 'preparing' | 'unavailable'
  items: PcGameItem[]
}

/** Lo que se mira de un aviso. */
export type PcGameMachine = Pick<
  ComputerPublicListing,
  'cpu' | 'cpuBrand' | 'gpu' | 'gpuModel' | 'gpuDedicated' | 'ramGb' | 'performance'
>

/** Las placas con trazado de rayos por hardware: RTX, RX 6300 en adelante y Arc. */
const RAY_TRACING = '^(?:rtx-|arc-|rx-(?:6[3-9]|7|9)\\d{2}(?!\\d))'

/**
 * ¿La memoria de video se le pide también a unos gráficos integrados? Usan la RAM, y si el juego nombra
 * una placa su límite ya lo dice el índice. Si sólo pide memoria («placa dedicada de 4 GB»), más de
 * 1 GB no se le puede dar por cumplido.
 */
const sharedMemoryFits = (need: PcGameNeed): boolean => need.gpu !== null || (need.vramGb ?? 0) <= 1

const reaches = (value: number | null | undefined, need: number): boolean => (value ?? 0) >= need

/** Cada pieza contra un requisito: `true` llega, `false` no llega, `null` el aviso no lo aclara. */
export function pcNeedChecks(
  pc: PcGameMachine,
  need: PcGameNeed
): Partial<Record<PcGamePart, boolean | null>> {
  // Los requisitos son de Windows.
  if (pc.cpuBrand === 'apple') return { mac: false }
  const { cpu, gpu } = pc
  const checks: Partial<Record<PcGamePart, boolean | null>> = {}
  if (need.cpu !== null)
    // Un «i7» sin modelo se cuenta como el más viejo: si ni así llega, puede ser uno más nuevo.
    checks.cpu = reaches(pc.performance?.cpu, need.cpu) || (cpu?.model ? false : null)
  // Sin placa nombrada, o con una dedicada sin modelo, no se sabe cuál es.
  const known = !!gpu && (gpu.integrated ? pc.gpuDedicated === false : !!gpu.model)
  if (need.gpu !== null)
    checks.gpu = reaches(pc.performance?.gpu, need.gpu) || (known ? false : null)
  if (need.vramGb !== null && gpu?.integrated) {
    if (!sharedMemoryFits(need)) checks.vram = false
  } else if (need.vramGb !== null)
    checks.vram =
      reaches(gpu?.vramGb, need.vramGb) ||
      reaches(gpu?.vramFloorGb, need.vramGb) ||
      (gpu?.vramGb ? false : null)
  if (need.ramGb !== null) checks.ram = reaches(pc.ramGb, need.ramGb) || (pc.ramGb ? false : null)
  if (need.rt) checks.rt = new RegExp(RAY_TRACING).test(pc.gpuModel ?? '') || (known ? false : null)
  return checks
}

const partsWhere = (
  checks: Partial<Record<PcGamePart, boolean | null>>,
  value: boolean | null
): PcGamePart[] => (Object.keys(checks) as PcGamePart[]).filter(part => checks[part] === value)

const uncomparedOf = (need: PcGameNeed): PcGamePart[] => [
  ...(need.cpu === null ? (['cpu'] as const) : []),
  ...(need.gpu === null ? (['gpu'] as const) : []),
]

export function pcGameVerdict(
  pc: PcGameMachine,
  game: Pick<PcGame, 'min' | 'rec'>
): PcGameVerdict | null {
  const base = game.min ?? game.rec
  if (!base) return null
  const checks = pcNeedChecks(pc, base)
  const uncompared = uncomparedOf(base)
  const failing = partsWhere(checks, false)
  if (failing.length) return { state: 'no', parts: failing, short: [], uncompared }
  const missing = partsWhere(checks, null)
  if (missing.length) return { state: 'unknown', parts: missing, short: [], uncompared }
  if (!game.rec) return { state: 'min', parts: [], short: [], uncompared }
  const better = pcNeedChecks(pc, game.rec)
  const below = partsWhere(better, false)
  if (below.length) return { state: 'min', parts: [], short: below, uncompared }
  const unsure = partsWhere(better, null)
  return unsure.length
    ? { state: 'min', parts: [], short: unsure, unsure: true, uncompared }
    : { state: 'rec', parts: [], short: [], uncompared: uncomparedOf(game.rec) }
}

/** La memoria de la placa: la que dice, la única de fábrica, o el piso de las que tuvo ese modelo. */
export const gpuMemoryMatch = (gb: number): Record<string, unknown> => ({
  $or: [{ 'gpu.vramGb': { $gte: gb } }, { 'gpu.vramFloorGb': { $gte: gb } }],
})

/** El filtro de Mongo que deja sólo las que CUMPLEN: lo que el aviso no aclara queda afuera. */
export function pcNeedMatch(need: PcGameNeed): Record<string, unknown>[] {
  const match: Record<string, unknown>[] = [
    { kindGroup: 'computer' },
    { cpuBrand: { $ne: 'apple' } },
  ]
  if (need.cpu !== null) match.push({ 'performance.cpu': { $gte: need.cpu } })
  if (need.gpu !== null) match.push({ 'performance.gpu': { $gte: need.gpu } })
  if (need.vramGb !== null)
    match.push(
      sharedMemoryFits(need)
        ? { $or: [{ 'gpu.integrated': true }, gpuMemoryMatch(need.vramGb)] }
        : { 'gpu.integrated': { $ne: true }, ...gpuMemoryMatch(need.vramGb) }
    )
  if (need.ramGb !== null) match.push({ ramGb: { $gte: need.ramGb } })
  if (need.rt) match.push({ gpuModel: { $regex: RAY_TRACING } })
  return match
}

/**
 * Lo que tiene que cumplir un aviso para que `pcGameVerdict` diga ese nivel: lo recomendado incluye lo
 * mínimo, y un juego que no publica recomendados se mira con lo que publica. `null` = nada comparable.
 */
export function pcGameNeeds(
  { min, rec }: Pick<PcGame, 'min' | 'rec'>,
  level: PcGameLevel
): PcGameNeed[] | null {
  const needs = (level === 'rec' ? [min, rec] : [min ?? rec]).filter(need => need !== null)
  return needs.length ? needs : null
}

// ── El buscador de juegos ──────────────────────────────────────────────────

/** Cómo se los nombra acá. */
const ALIASES: Readonly<Record<string, string>> = Object.freeze({
  gta: 'grand theft auto',
  lol: 'league of legends',
  cs: 'counter strike',
  csgo: 'counter strike',
  cs2: 'counter strike 2',
  re: 'resident evil',
  cod: 'call of duty',
  rdr: 'red dead redemption',
  rdr2: 'red dead redemption 2',
  tft: 'teamfight tactics',
  nfs: 'need for speed',
  mk: 'mortal kombat',
  fc: 'ea sports fc',
  fifa: 'ea sports fc',
  bf: 'battlefield',
  tlou: 'last of us',
  gow: 'god of war',
  ac: 'assassins creed',
  bg3: 'baldurs gate 3',
  r6: 'rainbow six',
  ds: 'dark souls',
  ets: 'euro truck simulator',
})
const ROMAN = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x']
const romanOf = (word: string): string =>
  ROMAN.indexOf(word) > 1 ? String(ROMAN.indexOf(word)) : word

const plain = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036F'’]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
const words = (text: string): string[] => plain(text).split(' ').filter(Boolean).map(romanOf)

/** Los juegos que coinciden con lo escrito, el mejor primero; sin texto, los más jugados. */
export function pcGameSearch<T extends Pick<PcGame, 'name' | 'rank'>>(
  games: readonly T[],
  text: string,
  limit: number
): T[] {
  // «re4», «gta5»: la abreviatura pegada al número.
  const raw = plain(text)
    .split(' ')
    .flatMap(word => {
      const [, name = '', number = ''] = /^([a-z]+)(\d+)$/.exec(word) ?? []
      // «f1» y «r6» son un nombre entero.
      return !ALIASES[word] && (ALIASES[name] || name.length > 2) ? [name, number] : word
    })
  const wanted = raw.flatMap(word => words(ALIASES[word] ?? word))
  if (!wanted.length) return [...games].sort((a, b) => a.rank - b.rank).slice(0, limit)
  return games
    .flatMap(game => {
      const name = words(game.name)
      // Un número es ese número; una palabra puede estar a medio escribir.
      const hit = wanted.every(word =>
        name.some(part => (/^\d+$/.test(word) ? part === word : part.startsWith(word)))
      )
      if (!hit) return []
      const exact = name.join(' ') === wanted.join(' ')
      const starts = name.join(' ').startsWith(wanted.join(' '))
      return [{ game, score: exact ? 0 : starts ? 1 : 2 }]
    })
    .sort((a, b) => a.score - b.score || a.game.rank - b.game.rank)
    .slice(0, limit)
    .map(({ game }) => game)
}

// ── Cómo se dice ───────────────────────────────────────────────────────────

export const PC_GAME_STATE_LABEL: Readonly<Record<PcGameState, string>> = Object.freeze({
  rec: 'Cumple lo recomendado',
  min: 'Cumple lo mínimo',
  no: 'No llega',
  unknown: 'Faltan datos',
})

export const PC_GAME_PART_LABEL: Readonly<Record<PcGamePart, string>> = Object.freeze({
  cpu: 'Procesador',
  gpu: 'Placa de video',
  vram: 'Memoria de la placa',
  ram: 'Memoria RAM',
  rt: 'Trazado de rayos',
  mac: 'Windows',
})

/** El porqué en una frase fija y, aparte, las piezas que nombra: así cada una se traduce sola. */
export function pcGameReason(verdict: PcGameVerdict): { text: string; parts: string[] } {
  const parts = (verdict.state === 'min' ? verdict.short : verdict.parts).map(
    part => PC_GAME_PART_LABEL[part]
  )
  if (verdict.parts.includes('mac'))
    return { text: 'Los requisitos son para Windows, no para Mac.', parts: [] }
  if (verdict.state === 'no') return { text: 'No llega a lo mínimo por:', parts }
  if (verdict.state === 'unknown') return { text: 'El aviso no aclara:', parts }
  if (verdict.state === 'rec')
    return {
      text: verdict.uncompared.length
        ? 'Lo que pudimos comparar llega.'
        : 'Procesador, placa y memoria llegan.',
      parts,
    }
  if (!parts.length) return { text: 'El juego no publica requisitos recomendados.', parts }
  return {
    text: verdict.unsure
      ? 'Para saber si llega a lo recomendado falta:'
      : 'No llega a lo recomendado por:',
    parts,
  }
}

/** Las filas «mínimo / recomendado» de un juego; una que no publica ninguno de los dos no va. */
export function pcGameRequirementRows(
  game: Pick<PcGame, 'min' | 'rec'>
): Array<{ part: string; min: string; rec: string }> {
  const gb = (value: number | null | undefined) => (value ? `${value} GB` : null)
  const row = (part: string, read: (need: PcGameNeed) => string | null) => {
    const [min, rec] = [game.min, game.rec].map(need => (need ? read(need) : null))
    return min || rec ? [{ part, min: min ?? '—', rec: rec ?? '—' }] : []
  }
  return [
    ...row(PC_GAME_PART_LABEL.cpu, need => need.cpuText),
    ...row(PC_GAME_PART_LABEL.gpu, need => need.gpuText),
    ...row(PC_GAME_PART_LABEL.vram, need => gb(need.vramGb)),
    ...row(PC_GAME_PART_LABEL.ram, need => gb(need.ramGb)),
    ...row('Espacio en disco', need => gb(need.storageGb)),
  ]
}

/** Los más jugados que se muestran sin buscar. */
export const PC_GAMES_POPULAR = 8
export const PC_GAMES_API = '/api/computadoras/juegos'
/** Hasta cuántos juegos a la vez en el filtro. */
export const PC_GAMES_FILTER_MAX = 6
