// Lee los rankings que deja `sync_directory_views.ts` y los arma como los dibuja la página, el índice y
// el bloque «Interés» de cada ficha. docs/app/MAS_VISTOS.md.
import { DirectoryViewDayModel, DirectoryViewSnapshotModel } from '../models/DirectoryViews'
import { daysBack, visitDay, visitDocId } from './directoryVisits'
import { segmentsOf } from './mostViewedSegments'
import {
  DEFAULT_VIEW_PERIOD,
  MOST_VIEWED_PAGES,
  mostViewedPage,
  rankOf,
  type ItemInterest,
  type MostViewedHubItem,
  type MostViewedKey,
  type MostViewedPeriod,
  type MostViewedResponse,
  type MostViewedRow,
  type MostViewedTop,
} from '../../utils/mostViewed'

type StoredRow = Omit<MostViewedRow, 'path'>
interface StoredPeriod extends Omit<MostViewedPeriod, 'segments'> {
  segments: Parameters<typeof segmentsOf>[1]
}
interface StoredSnapshot extends Omit<MostViewedResponse, 'status' | 'periods' | 'rows'> {
  directory: MostViewedKey
  periods: StoredPeriod[]
  rows: StoredRow[]
}

const MAX_MS = 5_000

const rowOf = (key: MostViewedKey, row: StoredRow): MostViewedRow => ({
  ...row,
  path: mostViewedPage(key).itemPath(row.id),
})

export async function readMostViewed(key: MostViewedKey): Promise<MostViewedResponse | null> {
  const stored = (await DirectoryViewSnapshotModel.findOne({ key }, { _id: 0, scale: 0 })
    .maxTimeMS(MAX_MS)
    .lean()) as StoredSnapshot | null
  if (!stored) return null
  const { generatedAt, since, ownSince, daily, periods, rows } = stored
  return {
    status: 'ok',
    generatedAt,
    since,
    ownSince,
    daily,
    periods: periods.map(period => ({ ...period, segments: segmentsOf(key, period.segments) })),
    rows: rows.map(row => rowOf(key, row)),
  }
}

/** El índice: las visitas de 30 días de cada directorio y lo primero de cada uno. */
export async function readMostViewedHub(
  each: number
): Promise<{ generatedAt: string; items: MostViewedHubItem[] } | null> {
  const stored = (await DirectoryViewSnapshotModel.find(
    { key: { $in: MOST_VIEWED_PAGES.map(page => page.key) } },
    { _id: 0, directory: 1, generatedAt: 1, periods: 1, rows: 1 }
  )
    .maxTimeMS(MAX_MS)
    .lean()) as unknown as StoredSnapshot[]
  if (!stored.length) return null
  const items = stored.map((snapshot): MostViewedHubItem => {
    const month = snapshot.periods.find(period => period.days === DEFAULT_VIEW_PERIOD)
    const rows = new Map(snapshot.rows.map(row => [row.id, row]))
    return {
      key: snapshot.directory,
      visits: month?.visits ?? 0,
      items: month?.items ?? 0,
      top: (month?.top ?? []).slice(0, each).flatMap((top: MostViewedTop) => {
        const row = rows.get(top.id)
        return row ? [{ ...rowOf(snapshot.directory, row), visits: top.visits }] : []
      }),
    }
  })
  const generatedAt = stored.map(snapshot => snapshot.generatedAt ?? '').sort()[0]!
  return { generatedAt, items }
}

type Scale = Array<[number, number]>
const SCALE_TTL_MS = 10 * 60_000
const scales = new Map<MostViewedKey, { at: number; scale: Promise<Scale> }>()

/** Cuántos elementos tienen cada cantidad de visitas: cambia una vez por hora. */
function scaleFor(key: MostViewedKey, now: number): Promise<Scale> {
  const cached = scales.get(key)
  if (cached && now - cached.at < SCALE_TTL_MS) return cached.scale
  const scale = DirectoryViewSnapshotModel.findOne({ key }, { _id: 0, scale: 1 })
    .maxTimeMS(MAX_MS)
    .lean()
    .then(stored => ((stored as { scale?: Scale } | null)?.scale ?? []) as Scale)
  scales.set(key, { at: now, scale })
  // Una lectura que falló no se guarda: el pedido siguiente vuelve a probar.
  scale.catch(() => scales.delete(key))
  return scale
}

const INTEREST_DAYS = 30

export async function readInterest(
  key: MostViewedKey,
  item: string,
  now: Date
): Promise<ItemInterest> {
  const today = visitDay(now)
  const days = Array.from({ length: INTEREST_DAYS }, (_, index) =>
    daysBack(today, INTEREST_DAYS - 1 - index)
  )
  const [rows, scale] = await Promise.all([
    DirectoryViewDayModel.collection
      .find(
        { _id: { $in: days.map(day => visitDocId(key, day, item)) } } as Record<string, unknown>,
        { projection: { _id: 0, day: 1, visits: 1, exits: 1 }, maxTimeMS: MAX_MS }
      )
      .toArray(),
    scaleFor(key, now.getTime()),
  ])
  const byDay = new Map(rows.map(row => [String(row.day), row]))
  const visits = days.map(day => Number(byDay.get(day)?.visits) || 0)
  const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0)
  const month = total(visits)
  return {
    week: total(visits.slice(-7)),
    month,
    exits: total(rows.map(row => Number(row.exits) || 0)),
    days: visits,
    ...rankOf(month, scale),
  }
}
