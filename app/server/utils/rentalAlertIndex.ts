import { LISTING_ALERT_KINDS, isListingAlertKind } from '../../utils/listingAlerts'
import type { RentalAlertKind } from '../../utils/rentalAlerts'
import {
  RentalAlertEventModel,
  RentalAlertIndexModel,
  type RentalAlertEventDoc,
  type RentalAlertIndexDoc,
} from '../models/RentalAlertEvent'
import { connectDb } from './db'
import { listingAlertInventoryUnchanged } from './listingAlertSources'
import { withRentalAlertLease } from './rentalAlertLease'
import { readAlertInventory } from './rentalAlertCandidates'
import { planRentalAlertMarks, writeRentalAlertMarks } from './rentalAlertMarks'
import { planRentalAlertPrices, writeRentalAlertPrices } from './rentalAlertPrices'

export interface RentalAlertIndexResult {
  state: RentalAlertIndexDoc
  added: RentalAlertEventDoc[]
}

/** Strictly monotonic milliseconds make Date boundaries safe even for two runs in one clock tick. */
export function rentalAlertFrontier(previous: Date | undefined, now: number): Date {
  return new Date(Math.max(now, previous ? new Date(previous).getTime() + 1 : now))
}

export async function refreshRentalAlertIndex(
  kind: RentalAlertKind,
  options: { dryRun?: boolean } = {}
): Promise<RentalAlertIndexResult> {
  await connectDb()
  const run = async (guard: () => Promise<void> = async () => {}) => {
    const previous = await RentalAlertIndexModel.findById(kind).lean()
    // The state is saved last, after every event and price of that version: nothing is left to read.
    if (
      !options.dryRun &&
      previous &&
      isListingAlertKind(kind) &&
      (await listingAlertInventoryUnchanged(kind, previous))
    )
      return { state: previous, added: [] }
    const inventory = await readAlertInventory(kind, Date.now(), guard)
    const frontier = rentalAlertFrontier(previous?.scannedAt, Date.now())
    const baseline = !previous || previous.algorithm !== inventory.algorithm
    const added: RentalAlertEventDoc[] = []
    for (let offset = 0; offset < inventory.ids.length; offset += 500) {
      await guard()
      const ids = inventory.ids.slice(offset, offset + 500)
      const keys = ids.map(id => `${kind}:${id}`)
      const known = new Set(
        (
          await RentalAlertEventModel.find({ _id: { $in: keys } })
            .select({ _id: 1 })
            .lean()
        ).map(row => row._id)
      )
      const fresh = ids
        .filter(id => !known.has(`${kind}:${id}`))
        .map(candidateId => ({
          _id: `${kind}:${candidateId}`,
          kind,
          candidateId,
          discoveredAt: frontier,
          baseline,
        }))
      // Price drops become events in the same ledger, so they share cursor, baseline and outbox.
      const priced = inventory.prices
        ? await planRentalAlertPrices(kind, ids, inventory.prices, frontier, baseline)
        : { events: [], writes: [] }
      const appeared = new Set(fresh.map(row => row.candidateId))
      const marked = inventory.marks
        ? await planRentalAlertMarks(
            kind,
            ids,
            inventory.marks,
            id => baseline || appeared.has(id),
            frontier
          )
        : { events: [], silent: [], writes: [] }
      fresh.push(...priced.events, ...marked.events)
      added.push(...fresh)
      if (!options.dryRun) await writeRentalAlertMarks(marked.silent)
      if (!options.dryRun && fresh.length)
        await RentalAlertEventModel.bulkWrite(
          fresh.map(row => ({
            updateOne: { filter: { _id: row._id }, update: { $setOnInsert: row }, upsert: true },
          })),
          { ordered: true }
        )
      if (!options.dryRun && (priced.writes.length || marked.writes.length)) {
        await guard()
        await writeRentalAlertPrices(priced.writes)
        await writeRentalAlertMarks(marked.writes)
      }
    }
    const state: RentalAlertIndexDoc = {
      _id: kind,
      scannedAt: frontier,
      baselineAt: baseline ? frontier : previous.baselineAt,
      algorithm: inventory.algorithm,
      sourceVersion: inventory.sourceVersion,
    }
    if (!options.dryRun) {
      await guard()
      await RentalAlertIndexModel.replaceOne({ _id: kind }, state, { upsert: true })
    }
    return { state, added }
  }
  // One lock per kind: events, prices, marks and the index document are all per kind, and four catalogues
  // scanned under one lock made every new subscription of another kind wait or fail meanwhile.
  return options.dryRun ? run() : withRentalAlertLease(`index:${kind}`, run)
}

/** A directory nobody follows yet is read once a day, so that its first alert finds it read. */
const PREWARM_MS = 24 * 3_600_000

/**
 * Creating an alert waits for the first reading of its directory, and the largest one has tens of
 * thousands of adverts. The runner calls this with nobody waiting: one directory per run.
 */
export async function prewarmRentalAlertIndex(
  active: readonly RentalAlertKind[],
  now = Date.now()
): Promise<RentalAlertKind | null> {
  await connectDb()
  const idle = LISTING_ALERT_KINDS.filter(kind => !active.includes(kind))
  const seen = new Map(
    (
      await RentalAlertIndexModel.find({ _id: { $in: idle } })
        .select({ _id: 1, scannedAt: 1 })
        .lean()
    ).map(row => [row._id, new Date(row.scannedAt).getTime()])
  )
  const due = idle
    .filter(kind => now - (seen.get(kind) ?? 0) > PREWARM_MS)
    .sort((a, b) => (seen.get(a) ?? 0) - (seen.get(b) ?? 0))
  let failure: unknown
  for (const kind of due)
    try {
      const { state } = await refreshRentalAlertIndex(kind)
      // Not published again since its last reading: nothing was read, so the next one gets the turn.
      if (new Date(state.scannedAt).getTime() !== seen.get(kind)) return kind
    } catch (error) {
      // A directory that cannot be read must not keep the others waiting.
      failure ??= error
    }
  if (failure) throw failure
  return null
}

/** Called before subscription creation/resume: observe the existing inventory synchronously, silently for that subscriber. */
export async function prepareRentalAlertBaseline(kind: RentalAlertKind): Promise<Date> {
  return (await refreshRentalAlertIndex(kind)).state.scannedAt
}
