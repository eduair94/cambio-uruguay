import { PcGameModel } from '../models/PcGame'
import { connectDb } from './db'
import { computerMatch, computerNormalizeQuery, type ComputerQuery } from '../../utils/computadoras'
import { multiFilterList } from '../../utils/multiFilter'
import { pcGameNeeds, type PcGame, type PcGameNeed } from '../../utils/pcGames'

/**
 * Los juegos comparables, enteros en memoria: son unos 3.000 documentos chicos que cambian una vez
 * por día, y el buscador y el filtro los recorren en cada pedido. Una lectura fallida no se guarda.
 */
const TTL_MS = 10 * 60_000
let cached: { at: number; games: Promise<PcGame[]> } | null = null

/** La vista previa de dev: lo que escribe `sync_pc_games.ts --dry-run --json=<archivo>`. */
async function preview(): Promise<PcGame[]> {
  const { readFile } = await import('node:fs/promises')
  const rows = JSON.parse(await readFile(process.env.PC_GAMES_PREVIEW_FILE!, 'utf8')) as Array<
    PcGame & { comparable?: boolean }
  >
  return rows.filter(game => game.comparable)
}

export function pcGames(): Promise<PcGame[]> {
  if (import.meta.dev && process.env.PC_GAMES_PREVIEW_FILE) return preview()
  if (cached && Date.now() - cached.at < TTL_MS) return cached.games
  const games = connectDb().then(
    () =>
      PcGameModel.find({ comparable: true })
        .select({ _id: 0, __v: 0, fields: 0, steamId: 0, comparable: 0 })
        .maxTimeMS(5_000)
        .lean() as unknown as Promise<PcGame[]>
  )
  cached = { at: Date.now(), games }
  games.then(
    // Todavía sin cargar: no se recuerda, así aparece apenas el job publica.
    rows => {
      if (!rows.length) cached = null
    },
    () => {
      cached = null
    }
  )
  return games
}

/** Los juegos del filtro, en su orden. Uno que no existe no está. */
export async function pcGamesOfQuery(query: Pick<ComputerQuery, 'juego'>): Promise<PcGame[]> {
  const slugs = multiFilterList(query.juego)
  if (!slugs.length) return []
  const bySlug = new Map((await pcGames()).map(game => [game.slug, game]))
  return slugs.flatMap(slug => bySlug.get(slug) ?? [])
}

/** Lo que pide cada juego del filtro; `null` si de alguno no se sabe: ese pedido no tiene resultados. */
export async function pcNeedOfQuery(query: ComputerQuery): Promise<PcGameNeed[] | null> {
  const games = await pcGamesOfQuery(query)
  if (games.length < multiFilterList(query.juego).length) return null
  const needs = games.map(game => pcGameNeeds(game, query.juegoNivel || 'min'))
  return needs.every(need => need !== null) ? needs.flat() : null
}

/** `computerMatch` con los juegos del filtro ya resueltos: lo usa todo el que filtra desde el servidor. */
export async function computerMatchOf(
  raw: Record<string, unknown>,
  today: string,
  freshDays: number
): Promise<Record<string, unknown>> {
  const query = computerNormalizeQuery(raw)
  return computerMatch(query, today, freshDays, await pcNeedOfQuery(query))
}
