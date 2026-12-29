import { ComputerCatalogModel } from '../../models/ComputerCatalog'
import { findClosedCopy } from '../../utils/closedCopy'
import { readComputerPreview } from '../../utils/computadorasPreview'
import { connectDb } from '../../utils/db'
import { findPcGames, gamesNamed, pcGames } from '../../utils/pcGames'
import { computerAvisoSlugValid } from '../../../utils/computadoras'
import { multiFilterList } from '../../../utils/multiFilter'
import {
  PC_GAMES_POPULAR,
  pcGameSearch,
  pcGameVerdict,
  type PcGameMachine,
  type PcGamesResponse,
} from '../../../utils/pcGames'

const MACHINE = {
  _id: 0,
  cpu: 1,
  cpuBrand: 1,
  gpu: 1,
  gpuModel: 1,
  gpuDedicated: 1,
  ramGb: 1,
  performance: 1,
} as const

/** Lo que declara un aviso, también uno que ya no se ofrece. */
async function machineOf(slug: string): Promise<PcGameMachine | null> {
  const file = await readComputerPreview()
  if (file) return file.items.find(item => item.slug === slug) ?? null
  await connectDb()
  const row = await ComputerCatalogModel.findOne({ slug, kindGroup: 'computer' })
    .select(MACHINE)
    .maxTimeMS(5_000)
    .lean()
  const found = row ?? (await findClosedCopy('computadoras', slug, MACHINE))?.row
  return (found as unknown as PcGameMachine | undefined) ?? null
}

/**
 * Los requisitos de los juegos: `?q=` busca, `?slugs=a,b` trae ésos y sin nada van los más jugados.
 * Con `?aviso=<slug>` cada uno trae además si ESA computadora lo corre.
 */
export default defineEventHandler(async (event): Promise<PcGamesResponse> => {
  const query = getQuery(event)
  const one = (value: unknown, max: number) => String(value ?? '').slice(0, max)
  const aviso = one(query.aviso, 120)
  if (aviso && !computerAvisoSlugValid(aviso))
    throw createError({ statusCode: 404, statusMessage: 'Aviso no encontrado' })
  const limit = Math.min(50, Math.max(1, Math.floor(Number(query.limit)) || PC_GAMES_POPULAR))

  let machine: PcGameMachine | null = null
  let items: PcGamesResponse['items']
  try {
    const slugs = multiFilterList(one(query.slugs, 1_000)).slice(0, 50)
    items = slugs.length
      ? await findPcGames(gamesNamed(slugs), slugs.length)
      : await findPcGames(games => pcGameSearch(games, one(query.q, 80), limit))
    if (!items.length && !(await pcGames()).length) {
      setResponseHeader(event, 'cache-control', 'no-store')
      return { status: 'preparing', items: [] }
    }
    if (aviso) machine = await machineOf(aviso)
  } catch {
    setResponseHeader(event, 'cache-control', 'no-store')
    return { status: 'unavailable', items: [] }
  }
  if (aviso && !machine) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({ statusCode: 404, statusMessage: 'Aviso no encontrado' })
  }
  setResponseHeader(
    event,
    'cache-control',
    items.length ? 'public, max-age=600, s-maxage=600' : 'no-store'
  )
  return {
    status: 'ok',
    items: machine
      ? items.map(game => ({ ...game, verdict: pcGameVerdict(machine, game) ?? undefined }))
      : items,
  }
})
