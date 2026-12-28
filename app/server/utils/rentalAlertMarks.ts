/**
 * Facts an advert gets after its first appearance. A listing is seen from its search card and read
 * hours later: until then «una PC con RTX» does not match it, and by then it is not a new advert. Each
 * fact that becomes known on an advert already in the ledger is one more event, `<advert>~mark~<path>`,
 * sent only to the searches that look at that fact.
 */
import type { RentalAlertKind } from '../../utils/rentalAlerts'
import type { RentalAlertEventDoc } from '../models/RentalAlertEvent'
import { RentalAlertMarkModel, type RentalAlertMarkDoc } from '../models/RentalAlertMark'

const SEPARATOR = '~mark~'

export function parseRentalAlertMarkId(id: string): { base: string; path: string } | null {
  const at = id.indexOf(SEPARATOR)
  return at > 0 ? { base: id.slice(0, at), path: id.slice(at + SEPARATOR.length) } : null
}

type MarkWrite = {
  updateOne: {
    filter: { _id: string }
    update: { $addToSet: { marks: { $each: string[] } } }
    upsert: true
  }
}

/**
 * Compare one batch with the ledger. The caller writes `silent` before the events of the adverts
 * (a crash in between must not announce a new advert's own facts later) and `writes` after them (a
 * crash in between finds the fact again instead of losing it).
 */
export async function planRentalAlertMarks(
  kind: RentalAlertKind,
  ids: string[],
  marks: ReadonlyMap<string, string[]>,
  /** First appearance: the advert is the news, with everything it already says. */
  isNew: (id: string) => boolean,
  frontier: Date
): Promise<{ events: RentalAlertEventDoc[]; silent: MarkWrite[]; writes: MarkWrite[] }> {
  const plan = {
    events: [] as RentalAlertEventDoc[],
    silent: [] as MarkWrite[],
    writes: [] as MarkWrite[],
  }
  const observed = ids.filter(id => marks.has(id))
  if (!observed.length) return plan
  const stored = new Map(
    (
      (await RentalAlertMarkModel.find({ _id: { $in: observed.map(id => `${kind}:${id}`) } })
        .select({ _id: 1, marks: 1 })
        .lean()) as RentalAlertMarkDoc[]
    ).map(row => [row._id, new Set(row.marks)])
  )
  for (const id of observed) {
    const _id = `${kind}:${id}`
    const fresh = marks.get(id)!.filter(path => !stored.get(_id)?.has(path))
    if (!fresh.length) continue
    const write: MarkWrite = {
      updateOne: {
        filter: { _id },
        update: { $addToSet: { marks: { $each: fresh } } },
        upsert: true,
      },
    }
    if (isNew(id)) {
      plan.silent.push(write)
      continue
    }
    plan.writes.push(write)
    for (const path of fresh) {
      const candidateId = `${id}${SEPARATOR}${path}`
      plan.events.push({
        _id: `${kind}:${candidateId}`,
        kind,
        candidateId,
        discoveredAt: frontier,
        baseline: false,
      })
    }
  }
  return plan
}

export async function writeRentalAlertMarks(writes: MarkWrite[]): Promise<void> {
  if (writes.length) await RentalAlertMarkModel.bulkWrite(writes, { ordered: false })
}
