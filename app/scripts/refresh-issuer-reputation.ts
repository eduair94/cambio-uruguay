// Vuelve a leer la reputación de los emisores de /tarjetas-de-debito-uruguay y reescribe
// `utils/issuerReputation.json`.
//
//   npm run reputation:refresh                 escribe sólo si algún emisor se movió de verdad
//   npm run reputation:refresh -- --dry        dice qué cambiaría
//   npm run reputation:refresh -- --force      escribe igual (la foto cumplió un mes)
//
// Lee dos rutas públicas del sitio, que ya leen todos los días otros jobs: no consulta Reddit ni las
// tiendas. Una fuente que no contesta o que perdió a un emisor conserva lo que había: la ausencia no
// es una opinión.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  materialChanges,
  reputationScore,
  type IssuerReputation,
  type ReputationSnapshot,
  type StoreRating,
} from '../utils/issuerReputation'
import { DEBIT_REDDIT_ENTITY, DEBIT_STORE_APP } from '../utils/debitCards'

const SITE = process.env.SITE_URL ?? 'https://cambio-uruguay.com'
const FILE = join(import.meta.dirname, '..', 'utils', 'issuerReputation.json')
const args = new Set(process.argv.slice(2))

interface RedditPayload {
  minSample?: number
  entities?: { id: string; net: number; opinions: number }[]
}
interface StoreFacts {
  status?: string
  rating?: number | null
  ratingCount?: number | null
}
interface StoresPayload {
  apps?: Record<string, { android?: StoreFacts; ios?: StoreFacts }>
}

async function read<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${SITE}${path}`, { signal: AbortSignal.timeout(20_000) })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return (await response.json()) as T
  } catch (error) {
    console.warn(
      `${path}: ${error instanceof Error ? error.message : error}. Se conserva lo anterior.`
    )
    return null
  }
}

function storeOf(facts: StoreFacts | undefined): StoreRating | null {
  if (facts?.status !== 'ok' || !facts.rating || !facts.ratingCount) return null
  return { rating: facts.rating, count: facts.ratingCount }
}

const before = JSON.parse(readFileSync(FILE, 'utf8')) as ReputationSnapshot
const [reddit, stores] = await Promise.all([
  read<RedditPayload>('/api/reddit-sentiment'),
  read<StoresPayload>('/api/useful-apps/stores'),
])
if (!reddit && !stores) {
  console.error('Ninguna de las dos fuentes contestó: no se toca nada.')
  process.exit(1)
}

const issuers: Record<string, IssuerReputation> = {}
for (const [cardId, entityId] of Object.entries(DEBIT_REDDIT_ENTITY)) {
  const kept = before.issuers[cardId]
  const entity = reddit?.entities?.find(item => item.id === entityId)
  const app = stores?.apps?.[DEBIT_STORE_APP[cardId] ?? '']
  issuers[cardId] = {
    reddit:
      entity && entity.opinions >= (reddit?.minSample ?? 5)
        ? { net: entity.net, opinions: entity.opinions }
        : (kept?.reddit ?? null),
    android: storeOf(app?.android) ?? kept?.android ?? null,
    ios: storeOf(app?.ios) ?? kept?.ios ?? null,
  }
}

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo' }).format(
  new Date()
)
const after: ReputationSnapshot = { asOf: today, issuers }
const moved = materialChanges(before, after)
for (const id of Object.keys(issuers))
  console.log(
    `${moved.includes(id) ? '*' : ' '} ${id.padEnd(20)} ${reputationScore(before.issuers[id])} -> ${reputationScore(issuers[id])}`
  )

if (!moved.length && !args.has('--force')) {
  console.log(`Sin cambios que publicar (foto del ${before.asOf}).`)
} else if (args.has('--dry')) {
  console.log('--dry: no se escribió.')
} else {
  writeFileSync(FILE, `${JSON.stringify(after, null, 2)}\n`)
  console.log(`Escrito: utils/issuerReputation.json (${today}).`)
}
