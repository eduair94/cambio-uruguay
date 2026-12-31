// La foto de `currency-negocios-nichos` con sus cuentas hechas, en memoria: la usan /donde-abrir-un-negocio-uruguay y
// /donde-abrir-un-restaurante-uruguay.
//
// En dev, `NICHOS_PREVIEW_FILE` apunta al JSON que escribe `sync_negocios_nichos.ts --dry-run --json=<archivo>`.
import { readFile } from 'node:fs/promises'
import type { NicheMoney, NichesSnapshot } from '../../utils/negocioNichos'
import { BusinessNichesModel } from '../models/BusinessNiches'
import { connectDb } from './db'
import { nicheMoney } from './negocioCasos'

const MEMO_MS = 10 * 60_000
export interface NichesRead {
  snapshot: NichesSnapshot
  money: NicheMoney
}
let memo: (NichesRead & { at: number }) | null = null

export async function readNiches(): Promise<NichesRead | null> {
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
