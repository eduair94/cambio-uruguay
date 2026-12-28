import { createHash } from 'node:crypto'
import type { RentalAlertCandidate, RentalAlertKind } from '../../utils/rentalAlerts'
import { RentalAlertModel, type RentalAlertDoc } from '../models/RentalAlert'
import {
  RentalAlertEventModel,
  type RentalAlertEventDoc,
  type RentalAlertIndexDoc,
} from '../models/RentalAlertEvent'
import {
  RentalAlertOutboxModel,
  type RentalAlertChannelState,
  type RentalAlertOutboxDoc,
} from '../models/RentalAlertOutbox'
import { connectDb } from './db'
import { leadAlertTier } from './leadAlertAccess'
import { tierAtLeast } from '../../utils/adFree'
import {
  prewarmRentalAlertIndex,
  refreshRentalAlertIndex,
  type RentalAlertIndexResult,
} from './rentalAlertIndex'
import { withRentalAlertLease } from './rentalAlertLease'
import {
  alertEventWanted,
  alertFiltersCurrent,
  alertWantsPriceDrops,
  alertWithStoredFilters,
  groupAlertCandidates,
  matchAlertCandidates,
} from './rentalAlertCandidates'
import { deliverRentalAlertChannel } from './rentalAlertDelivery'

const EVENT_PAGE = 500
const DIGEST_LIMIT = 200
const CHANNELS = ['email', 'push'] as const
type Channel = (typeof CHANNELS)[number]
type DeliveryResult = { status: 'sent' | 'unavailable' | 'failed' | 'uncertain'; reason?: string }

export function rentalAlertDeliveryEnabled(): boolean {
  if (
    process.env.NODE_ENV !== 'production' ||
    import.meta.dev ||
    import.meta.prerender ||
    process.env.RENTAL_ALERTS_ENABLED === '0'
  )
    return false
  const enabled = useRuntimeConfig().rentalAlerts?.enabled
  return enabled !== false && String(enabled).toLowerCase() !== 'false' && String(enabled) !== '0'
}
export function rentalAlertChannelRetryable(state: RentalAlertChannelState): boolean {
  return state.status === 'pending' || (state.status === 'failed' && state.attempts < 3)
}

/** Persist intent BEFORE the transport call; an interrupted sending attempt is ambiguous, not safe to repeat. */
export async function executeRentalAlertChannels(deps: {
  channels: RentalAlertOutboxDoc['channels']
  now: number
  save: (channel: Channel, state: RentalAlertChannelState) => Promise<void>
  deliver: (channel: Channel) => Promise<DeliveryResult>
}): Promise<RentalAlertOutboxDoc['channels']> {
  const states = structuredClone(deps.channels)
  for (const channel of CHANNELS) {
    let state = states[channel]
    if (state.status === 'sending') {
      state = { ...state, status: 'uncertain', reason: 'interrupted_delivery', nextAttemptAt: null }
      await deps.save(channel, state)
      states[channel] = state
      continue
    }
    if (
      !rentalAlertChannelRetryable(state) ||
      (state.nextAttemptAt && new Date(state.nextAttemptAt).getTime() > deps.now)
    )
      continue
    state = { status: 'sending', attempts: state.attempts + 1, nextAttemptAt: null, reason: null }
    await deps.save(channel, state)
    let outcome: DeliveryResult
    try {
      outcome = await deps.deliver(channel)
    } catch {
      outcome = { status: 'uncertain', reason: 'transport_interrupted' }
    }
    state = {
      ...state,
      status: outcome.status,
      reason: outcome.reason?.slice(0, 100) || null,
      nextAttemptAt:
        outcome.status === 'failed' && state.attempts < 3
          ? new Date(deps.now + 600_000 * 2 ** (state.attempts - 1))
          : null,
    }
    await deps.save(channel, state)
    states[channel] = state
  }
  return states
}

export function rentalAlertCursor(
  alert: RentalAlertDoc,
  index: RentalAlertIndexDoc
): { at: Date; id: string } {
  const baseline = Math.max(
    new Date(alert.startsAt).getTime(),
    new Date(index.baselineAt).getTime()
  )
  const cursor = alert.cursorAt ? new Date(alert.cursorAt).getTime() : 0
  return cursor > baseline
    ? { at: new Date(cursor), id: alert.cursorId || '' }
    : { at: new Date(baseline), id: '\uFFFF' }
}
export function rentalAlertAfter(cursor: { at: Date; id: string }) {
  return {
    $or: [
      { discoveredAt: { $gt: cursor.at } },
      { discoveredAt: cursor.at, candidateId: { $gt: cursor.id } },
    ],
  }
}

export function rentalAlertDigestDue(
  alert: Pick<RentalAlertDoc, 'frequency' | 'lastNotifiedAt'>,
  createdAt: Date | null,
  now: number
): boolean {
  const latest = Math.max(
    createdAt ? new Date(createdAt).getTime() : 0,
    alert.lastNotifiedAt ? new Date(alert.lastNotifiedAt).getTime() : 0
  )
  return !latest || now - latest >= (alert.frequency === 'daily' ? 86_400_000 : 3_600_000)
}

/** Stop at the last accepted event when a digest fills; following events remain unread. */
export function rentalAlertSelectEvents(
  events: RentalAlertEventDoc[],
  matches: RentalAlertCandidate[],
  remaining: number
) {
  const byId = new Map(matches.map(candidate => [candidate.id, candidate]))
  const selected: RentalAlertCandidate[] = []
  let last: RentalAlertEventDoc | undefined
  for (const event of events) {
    last = event
    const candidate = byId.get(event.candidateId)
    if (candidate) selected.push(candidate)
    if (selected.length === remaining) break
  }
  return { selected, last }
}

const alertFields = '+emailAddress +unsubscribeToken'
async function currentAlert(id: string) {
  const alert = (await RentalAlertModel.findById(id)
    .select(alertFields)
    .lean()) as RentalAlertDoc | null
  return alert ? alertWithStoredFilters(alert) : null
}
async function persistCursor(
  alert: RentalAlertDoc,
  cursor: { at: Date; id: string },
  guard: () => Promise<void>
) {
  await guard()
  await RentalAlertModel.updateOne(
    { _id: alert._id, active: true, revision: alert.revision },
    { $set: { cursorAt: cursor.at, cursorId: cursor.id, lastCheckedAt: new Date() } }
  )
}

/** How far back to look for an earlier notice: a fact is learned hours or days after the advert. */
const LATE_MS = 60 * 86_400_000

/**
 * A fact learned late is news only to whoever has not been sent that advert. The digest matches the
 * live rows, so it may already have used a fact that the index sees in its next reading.
 */
export async function withoutSentLate(
  alertId: string,
  matches: RentalAlertCandidate[]
): Promise<RentalAlertCandidate[]> {
  const base = (id: string) => id.split('~')[0]!
  const late = [...new Set(matches.filter(item => item.late).map(item => base(item.id)))]
  if (!late.length) return matches
  const rows = await RentalAlertOutboxModel.aggregate<{ _id: string }>([
    {
      $match: {
        alertId,
        state: { $ne: 'cancelled' },
        createdAt: { $gte: new Date(Date.now() - LATE_MS) },
      },
    },
    { $unwind: '$candidateIds' },
    { $group: { _id: { $arrayElemAt: [{ $split: ['$candidateIds', '~'] }, 0] } } },
    { $match: { _id: { $in: late } } },
  ]).option({ maxTimeMS: 15_000 })
  const sent = new Set(rows.map(row => row._id))
  return matches.filter(item => !item.late || !sent.has(base(item.id)))
}

async function gather(alert: RentalAlertDoc, index: RentalAlertIndexResult, now: number) {
  let cursor = rentalAlertCursor(alert, index.state)
  const candidates: RentalAlertCandidate[] = []
  for (;;) {
    const events = (await RentalAlertEventModel.find({
      kind: alert.kind,
      baseline: false,
      $and: [rentalAlertAfter(cursor), { discoveredAt: { $lte: index.state.scannedAt } }],
    })
      .sort({ discoveredAt: 1, candidateId: 1 })
      .limit(EVENT_PAGE)
      .maxTimeMS(15_000)
      .lean()) as RentalAlertEventDoc[]
    // Dry-run additions have not been inserted; merge them into precisely the same event ordering.
    const extra = index.added.filter(
      event =>
        !event.baseline &&
        (event.discoveredAt.getTime() > cursor.at.getTime() ||
          (event.discoveredAt.getTime() === cursor.at.getTime() && event.candidateId > cursor.id))
    )
    const page = [...new Map([...events, ...extra].map(event => [event._id, event])).values()]
      .sort(
        (a, b) =>
          new Date(a.discoveredAt).getTime() - new Date(b.discoveredAt).getTime() ||
          (a.candidateId < b.candidateId ? -1 : a.candidateId > b.candidateId ? 1 : 0)
      )
      .slice(0, EVENT_PAGE)
    if (!page.length) break
    // Unwanted events are still walked by the selection below, so the cursor moves past them.
    const wanted = page.filter(event => alertEventWanted(alert, event))
    const matches = wanted.length
      ? await withoutSentLate(
          String(alert._id),
          await matchAlertCandidates(
            alert.kind,
            alert.filters,
            wanted.map(event => event.candidateId),
            { priceDrops: alertWantsPriceDrops(alert), now }
          )
        )
      : []
    const selected = rentalAlertSelectEvents(page, matches, DIGEST_LIMIT - candidates.length)
    candidates.push(...selected.selected)
    if (selected.last)
      cursor = { at: new Date(selected.last.discoveredAt), id: selected.last.candidateId }
    if (candidates.length === DIGEST_LIMIT || page.length < EVENT_PAGE) break
  }
  return { candidates, cursor }
}

export function rentalAlertOutboxCurrent(
  alert: RentalAlertDoc | null,
  outbox: RentalAlertOutboxDoc,
  index: RentalAlertIndexDoc
): boolean {
  return Boolean(
    alert?.active &&
    alert.uid === outbox.uid &&
    alert.kind === outbox.kind &&
    alert.revision === outbox.revision &&
    index.algorithm === outbox.algorithm &&
    new Date(outbox.createdAt).getTime() >= new Date(index.baselineAt).getTime()
  )
}

async function cancelInactiveOutboxes() {
  let after = ''
  for (;;) {
    const rows = await RentalAlertOutboxModel.find({
      state: 'pending',
      ...(after ? { _id: { $gt: after } } : {}),
    })
      .sort({ _id: 1 })
      .limit(200)
      .lean()
    const ids = rows.map(row => row.alertId).filter(id => /^[a-f0-9]{24}$/i.test(id))
    const alerts = new Map(
      (
        await RentalAlertModel.find({ _id: { $in: ids } })
          .select({ _id: 1, active: 1, revision: 1, uid: 1 })
          .lean()
      ).map(alert => [String(alert._id), alert])
    )
    const cancelled = rows.filter(row => {
      const alert = alerts.get(row.alertId)
      return !alert?.active || alert.revision !== row.revision || alert.uid !== row.uid
    })
    if (cancelled.length)
      await RentalAlertOutboxModel.updateMany(
        { _id: { $in: cancelled.map(row => row._id) }, state: 'pending' },
        { $set: { state: 'cancelled', completedAt: new Date() } }
      )
    if (rows.length < 200) break
    after = rows.at(-1)!._id
  }
}

/**
 * A followed advert that sold has nothing more to say: once a notice about the sale reached at
 * least one channel, the watch ends (a pause, as the account panel shows it). A reservation can fall
 * through, so it keeps the watch going. Only after the outbox is complete: a push still being
 * retried would be cancelled by a paused subscription.
 */
export async function endListingWatchIfSold(
  alert: Pick<RentalAlertDoc, '_id' | 'kind' | 'revision'>,
  candidates: RentalAlertCandidate[],
  channels: RentalAlertOutboxDoc['channels']
): Promise<boolean> {
  if (alert.kind !== 'listing-watch') return false
  if (!candidates.some(candidate => candidate.watchState === 'sold')) return false
  if (!CHANNELS.some(channel => channels[channel].status === 'sent')) return false
  await RentalAlertModel.updateOne(
    { _id: alert._id, revision: alert.revision, active: true },
    { $set: { active: false }, $inc: { revision: 1 } }
  )
  return true
}

/** `unknown` when the donations could not be read: a number is never sent on a guess. */
async function leadAlertAccess(alert: RentalAlertDoc): Promise<'yes' | 'no' | 'unknown'> {
  try {
    const tier = await leadAlertTier(alert.uid, {
      email: alert.emailAddress ?? null,
      // Stored only from a verified account (requireChannels), so it may stand for the session's.
      emailVerified: Boolean(alert.emailAddress),
    })
    return tierAtLeast(tier, 'completo') ? 'yes' : 'no'
  } catch {
    return 'unknown'
  }
}

async function deliverOutbox(
  alert: RentalAlertDoc,
  outbox: RentalAlertOutboxDoc,
  index: RentalAlertIndexDoc,
  guard: () => Promise<void>
) {
  if (!rentalAlertOutboxCurrent(alert, outbox, index)) {
    await RentalAlertOutboxModel.updateOne(
      { _id: outbox._id, state: 'pending' },
      { $set: { state: 'cancelled', completedAt: new Date() } }
    )
    return 0
  }
  await persistCursor(alert, { at: outbox.cursorAt, id: outbox.cursorId }, guard)
  // A lead search sends full numbers: only while the account still has the donation. A period that
  // ended drops the digest (no backlog arrives the day it is renewed) and keeps the search saved.
  if (alert.kind === 'lead-search') {
    const access = await leadAlertAccess(alert)
    // Unknown leaves the digest pending for the next run.
    if (access === 'unknown') return 0
    if (access === 'no') {
      await RentalAlertOutboxModel.updateOne(
        { _id: outbox._id },
        { $set: { state: 'cancelled', completedAt: new Date() } }
      )
      return 0
    }
  }
  const candidates = groupAlertCandidates(
    await matchAlertCandidates(alert.kind, alert.filters, outbox.candidateIds, {
      priceDrops: alertWantsPriceDrops(alert),
    })
  )
  if (!candidates.length) {
    await RentalAlertOutboxModel.updateOne(
      { _id: outbox._id },
      { $set: { state: 'cancelled', completedAt: new Date() } }
    )
    return 0
  }
  let sent = 0
  const channels = await executeRentalAlertChannels({
    channels: outbox.channels,
    now: Date.now(),
    save: async (channel, state) => {
      await guard()
      await RentalAlertOutboxModel.updateOne(
        { _id: outbox._id, state: 'pending' },
        { $set: { [`channels.${channel}`]: state } }
      )
      if (state.status === 'sent') {
        sent++
        await RentalAlertModel.updateOne(
          { _id: alert._id, revision: alert.revision },
          { $set: { lastNotifiedAt: new Date() } }
        )
      }
    },
    deliver: async channel => {
      await guard()
      const fresh = await currentAlert(String(alert._id))
      if (!fresh?.active || fresh.revision !== outbox.revision || !fresh.channels[channel])
        return { status: 'unavailable', reason: 'subscription_changed' }
      return deliverRentalAlertChannel({
        channel,
        alert: fresh,
        candidates,
        deliveryId: `${outbox._id}:${channel}`,
      })
    },
  })
  if (CHANNELS.every(channel => !rentalAlertChannelRetryable(channels[channel]))) {
    await RentalAlertOutboxModel.updateOne(
      { _id: outbox._id },
      { $set: { state: 'complete', completedAt: new Date() } }
    )
    // No lease check here: the update is guarded by revision and `active` itself, and a lease lost
    // between the two writes would otherwise leave a sold watch active forever (the outbox is done).
    await endListingWatchIfSold(alert, candidates, channels)
  }
  return sent
}

async function processAlert(alertId: string, index: RentalAlertIndexResult, dryRun: boolean) {
  const run = async (guard: () => Promise<void> = async () => {}) => {
    const alert = await currentAlert(alertId)
    if (!alert?.active) return { candidates: 0, sent: 0 }
    // Filters the directory now reads differently would match more than was asked: send nothing,
    // pending digests included, until the person recreates the alert (the account panel says so).
    if (!alertFiltersCurrent(alert)) return { candidates: 0, sent: 0 }
    if (!dryRun) {
      await RentalAlertOutboxModel.updateMany(
        { alertId, state: 'pending', revision: { $ne: alert.revision } },
        { $set: { state: 'cancelled', completedAt: new Date() } }
      )
      await RentalAlertModel.updateOne(
        { _id: alert._id, revision: alert.revision },
        { $set: { lastCheckedAt: new Date() } }
      )
    }
    const pending = (await RentalAlertOutboxModel.findOne({
      alertId,
      revision: alert.revision,
      state: 'pending',
    })
      .sort({ createdAt: 1 })
      .lean()) as RentalAlertOutboxDoc | null
    if (pending) {
      if (dryRun)
        return {
          candidates: (
            await matchAlertCandidates(alert.kind, alert.filters, pending.candidateIds, {
              priceDrops: alertWantsPriceDrops(alert),
            })
          ).length,
          sent: 0,
        }
      return {
        candidates: pending.candidateIds.length,
        sent: await deliverOutbox(alert, pending, index.state, guard),
      }
    }
    const recent = await RentalAlertOutboxModel.findOne({
      alertId,
      revision: alert.revision,
      state: { $ne: 'cancelled' },
    })
      .sort({ createdAt: -1 })
      .select({ createdAt: 1 })
      .lean()
    if (!rentalAlertDigestDue(alert, recent?.createdAt ?? null, Date.now()))
      return { candidates: 0, sent: 0 }
    const batch = await gather(alert, index, Date.now())
    if (dryRun) return { candidates: batch.candidates.length, sent: 0 }
    if (!batch.candidates.length) {
      await persistCursor(alert, batch.cursor, guard)
      return { candidates: 0, sent: 0 }
    }
    const key = createHash('sha256')
      .update(`${alertId}|${alert.revision}|${batch.cursor.at.toISOString()}|${batch.cursor.id}`)
      .digest('hex')
    const channel = (enabled: boolean): RentalAlertChannelState => ({
      status: enabled ? 'pending' : 'skipped',
      attempts: 0,
      nextAttemptAt: null,
      reason: null,
    })
    const outbox: RentalAlertOutboxDoc = {
      _id: key,
      alertId,
      uid: alert.uid,
      kind: alert.kind,
      revision: alert.revision,
      algorithm: index.state.algorithm,
      candidateIds: batch.candidates.map(candidate => candidate.id),
      cursorAt: batch.cursor.at,
      cursorId: batch.cursor.id,
      state: 'pending',
      channels: { email: channel(alert.channels.email), push: channel(alert.channels.push) },
      createdAt: new Date(),
      completedAt: null,
    }
    await guard()
    await RentalAlertOutboxModel.updateOne({ _id: key }, { $setOnInsert: outbox }, { upsert: true })
    await persistCursor(alert, batch.cursor, guard)
    return {
      candidates: batch.candidates.length,
      sent: await deliverOutbox(alert, outbox, index.state, guard),
    }
  }
  if (dryRun) return run()
  const alert = await RentalAlertModel.findById(alertId).select({ uid: 1 }).lean()
  return alert ? withRentalAlertLease(`uid:${alert.uid}`, run) : { candidates: 0, sent: 0 }
}

export async function runRentalAlerts(options: { dryRun?: boolean } = {}) {
  const dryRun = options.dryRun === true
  if (!dryRun && !rentalAlertDeliveryEnabled())
    return { skipped: 'delivery_disabled', checked: 0, candidates: 0, sent: 0 }
  await connectDb()
  const run = async () => {
    if (!dryRun) await cancelInactiveOutboxes()
    const kinds = (await RentalAlertModel.distinct('kind', { active: true })) as RentalAlertKind[]
    const indexes = new Map<RentalAlertKind, RentalAlertIndexResult>()
    const errors: string[] = []
    for (const kind of kinds)
      try {
        indexes.set(kind, await refreshRentalAlertIndex(kind, { dryRun }))
      } catch {
        errors.push(`index:${kind}`)
      }
    let after = ''
    const totals = { checked: 0, candidates: 0, sent: 0 }
    for (;;) {
      const alerts = await RentalAlertModel.find({
        active: true,
        ...(after ? { _id: { $gt: after } } : {}),
      })
        .select({ _id: 1, kind: 1 })
        .sort({ _id: 1 })
        .limit(100)
        .lean()
      for (const alert of alerts) {
        const index = indexes.get(alert.kind)
        if (!index) continue
        try {
          const result = await processAlert(String(alert._id), index, dryRun)
          totals.checked++
          totals.candidates += result.candidates
          totals.sent += result.sent
        } catch {
          errors.push(`alert:${String(alert._id)}`)
        }
      }
      if (alerts.length < 100) break
      after = String(alerts.at(-1)!._id)
    }
    let prewarmed: RentalAlertKind | null = null
    if (!dryRun)
      try {
        prewarmed = await prewarmRentalAlertIndex(kinds)
      } catch {
        errors.push('prewarm')
      }
    return { dryRun, ...totals, prewarmed, errors }
  }
  return dryRun ? run() : withRentalAlertLease('runner', run)
}
