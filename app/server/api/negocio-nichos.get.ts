// Dónde falta cada rubro, para /donde-abrir-un-negocio-uruguay: `?rubro=`, `?zona=` o los dos.
//
// En dev, `NICHOS_PREVIEW_FILE` apunta al JSON que escribe `sync_negocios_nichos.ts --dry-run --json=<archivo>`.
import { readFile } from 'node:fs/promises'
import {
  emptyNiches,
  type NicheMoney,
  nichesQuery,
  type NichesSnapshot,
  nichesView,
  type NichesView,
} from '../../utils/negocioNichos'
import { BusinessNichesModel } from '../models/BusinessNiches'
import { connectDb } from '../utils/db'
import { nicheMoney } from '../utils/negocioCasos'
import { negociosCacheControl } from '../utils/negocios'

const MEMO_MS = 10 * 60_000
interface Read {
  snapshot: NichesSnapshot
  money: NicheMoney
}
let memo: (Read & { at: number }) | null = null

async function readSnapshot(): Promise<Read | null> {
  if (memo && Date.now() - memo.at < MEMO_MS) return memo
  try {
    let snapshot: NichesSnapshot | null
    if (import.meta.dev && process.env.NICHOS_PREVIEW_FILE) {
      snapshot = JSON.parse(await readFile(process.env.NICHOS_PREVIEW_FILE, 'utf8'))
    } else {
      await connectDb()
      snapshot = await BusinessNichesModel.findOne({ key: 'uy' })
        .select({ _id: 0, key: 0 })
        .lean<NichesSnapshot>()
    }
    if (!snapshot) return null
    // La misma foto sigue valiendo: no se rehace la cuenta.
    const money =
      memo?.snapshot.generatedAt === snapshot.generatedAt ? memo.money : nicheMoney(snapshot)
    memo = { snapshot, money, at: Date.now() }
    return memo
  } catch (error) {
    if (memo) return memo
    throw error
  }
}

export default defineEventHandler(async (event): Promise<NichesView> => {
  let view: NichesView
  try {
    const read = await readSnapshot()
    view = read
      ? nichesView(read.snapshot, nichesQuery(getQuery(event)), read.money)
      : emptyNiches('preparing')
  } catch (error) {
    console.warn('[nichos] no se pudo leer', error)
    view = emptyNiches('unavailable')
  }
  setResponseHeader(event, 'cache-control', negociosCacheControl(view.status === 'ready'))
  return view
})
