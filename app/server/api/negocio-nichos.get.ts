// Dónde falta cada rubro, para /donde-abrir-un-negocio-uruguay: `?rubro=`, `?zona=` o los dos.
//
// En dev, `NICHOS_PREVIEW_FILE` apunta al JSON que escribe `sync_negocios_nichos.ts --dry-run --json=<archivo>`.
import { readFile } from 'node:fs/promises'
import {
  emptyNiches,
  nichesQuery,
  type NichesSnapshot,
  nichesView,
  type NichesView,
} from '../../utils/negocioNichos'
import { BusinessNichesModel } from '../models/BusinessNiches'
import { connectDb } from '../utils/db'
import { negociosCacheControl } from '../utils/negocios'

const MEMO_MS = 10 * 60_000
let memo: { snapshot: NichesSnapshot; at: number } | null = null

async function readSnapshot(): Promise<NichesSnapshot | null> {
  if (memo && Date.now() - memo.at < MEMO_MS) return memo.snapshot
  try {
    let snapshot: NichesSnapshot | null
    if (import.meta.dev && process.env.NICHOS_PREVIEW_FILE) {
      snapshot = JSON.parse(await readFile(process.env.NICHOS_PREVIEW_FILE, 'utf8'))
    } else {
      await connectDb()
      snapshot = await BusinessNichesModel.findOne({ key: 'uy' })
        .select({ _id: 0, generatedAt: 1, rubros: 1, zones: 1, cells: 1, spots: 1 })
        .lean<NichesSnapshot>()
    }
    if (snapshot) memo = { snapshot, at: Date.now() }
    return snapshot
  } catch (error) {
    if (memo) return memo.snapshot
    throw error
  }
}

export default defineEventHandler(async (event): Promise<NichesView> => {
  let view: NichesView
  try {
    const snapshot = await readSnapshot()
    view = snapshot ? nichesView(snapshot, nichesQuery(getQuery(event))) : emptyNiches('preparing')
  } catch (error) {
    console.warn('[nichos] no se pudo leer', error)
    view = emptyNiches('unavailable')
  }
  setResponseHeader(event, 'cache-control', negociosCacheControl(view.status === 'ready'))
  return view
})
