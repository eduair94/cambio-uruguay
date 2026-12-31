// Los locales de /donde-abrir-un-restaurante-uruguay con las cuentas de cada tipo de comida ya hechas. Son unas 15.000: se
// hacen una vez por foto, de a tandas para no frenar a los demás pedidos, y quedan en memoria.
//
// En dev, `LOCALES_COMIDA_PREVIEW_FILE` apunta al JSON de `sync_negocios_nichos.ts --dry-run --food-json=<archivo>`, y
// `NICHOS_PREVIEW_FILE` al de la misma corrida.
import { readFile } from 'node:fs/promises'
import { economiaOf } from '../../utils/negocioEconomia'
import {
  type FoodPremisesSnapshot,
  kindSummaries,
  premiseDesk,
  type PremiseDetail,
  type PremiseRow,
  type PremisesDocument,
} from '../../utils/negocioLocales'
import type { NichesSnapshot } from '../../utils/negocioNichos'
import { FoodPremisesModel } from '../models/FoodPremises'
import { connectDb } from './db'
import { readNiches } from './negocioNichos'

const MEMO_MS = 10 * 60_000
/** Cuántos locales se calculan antes de dejar pasar a otro pedido. */
const BATCH = 50
interface Memo {
  id: string
  at: number
  document: PremisesDocument
  food: FoodPremisesSnapshot
  niches: NichesSnapshot
}
let memo: Memo | null = null
let reading: Promise<Memo | null> | null = null

async function readFood(): Promise<FoodPremisesSnapshot | null> {
  if (import.meta.dev && process.env.LOCALES_COMIDA_PREVIEW_FILE)
    return JSON.parse(await readFile(process.env.LOCALES_COMIDA_PREVIEW_FILE, 'utf8'))
  await connectDb()
  return FoodPremisesModel.findOne({ key: 'uy' })
    .select({ _id: 0, key: 0 })
    .lean<FoodPremisesSnapshot>()
}

async function build(): Promise<Memo | null> {
  const [read, food] = await Promise.all([readNiches(), readFood()])
  const niches = read?.snapshot
  if (!food || !niches?.prices) return null
  const id = `${food.generatedAt} ${niches.generatedAt}`
  if (memo?.id === id) return (memo = { ...memo, at: Date.now() })
  const desk = premiseDesk(food, niches, economiaOf)
  const rows: PremiseRow[] = []
  for (let i = 0; i < food.premises.length; i += BATCH) {
    rows.push(...food.premises.slice(i, i + BATCH).flatMap(premise => desk.rowOf(premise) ?? []))
    await new Promise(resolve => setImmediate(resolve))
  }
  const { generatedAt, check, excluded } = food
  const document = { generatedAt, rows, kinds: kindSummaries(rows), check, excluded }
  return (memo = { id, at: Date.now(), document, food, niches })
}

/** Lo que hay en memoria contesta aunque esté viejo; la foto nueva se arma mientras tanto. null si todavía no hay ninguna. */
async function read(): Promise<Memo | null> {
  if (!memo || Date.now() - memo.at >= MEMO_MS) reading ??= build().finally(() => (reading = null))
  if (!memo) return reading
  reading?.catch(error => console.warn('[locales] sigue la foto anterior', error))
  return memo
}

export async function readPremises(): Promise<PremisesDocument | null> {
  return (await read())?.document ?? null
}

/** Un local y las cuentas de un tipo de comida; sin tipo, las del que mejor cierra. null si ya no está publicado. */
export async function readPremise(id: string, wanted: unknown): Promise<PremiseDetail | null> {
  const found = await read()
  const premise = found?.document.rows.find(row => row.id === id)
  if (!found || !premise) return null
  const rubro =
    premise.options.find(option => option.rubro === wanted)?.rubro ?? premise.options[0]!.rubro
  const { food, niches } = found
  const { context, setup } = premiseDesk(food, niches, economiaOf).caseOf(premise, rubro)!
  const { m2, salesUyu, rentUyu, equipped } = setup
  return {
    premise,
    economia: context.economia,
    zone: niches.zones.find(zone => zone.id === premise.zone)!,
    cell: niches.cells.find(cell => cell.zone === premise.zone && cell.rubro === rubro)!,
    prices: niches.prices,
    usdUyu: niches.usdUyu,
    start: {
      m2,
      salesUyu,
      ...(premise.op === 'alquiler' && { rentUyu }),
      ...(equipped && { equipped }),
    },
  }
}
