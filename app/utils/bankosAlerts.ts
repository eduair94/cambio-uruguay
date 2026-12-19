// Pure logic for the discount alerts (push + email) on /descuentos-con-tarjeta-uruguay.
// No Vue, no I/O, no Firebase — the scheduled task (server/tasks/bankos/alerts.ts) supplies the
// catalog, the stored state and the sender, so every decision here is unit-testable.
//
// Since 2026-12-19 the alerts read the MERGED catalog (Bankos + Tengui) and keep a map of active
// offers `offerId → fingerprint` instead of the v1 list of seen (bank, brand) pairs: see
// "Offer ledger" below and docs/app/DESCUENTOS_FUENTES.md, «Alertas». The v1 helpers
// (`currentPairs`, `newPairs`, `trimSeen`) stay for the old ledger document, which is kept as is.

import { BANKOS_CARD_BY_ID } from './bankos'
import { renderEmail, type EmailBlock } from './emailTemplate'
import {
  shortHash,
  type CatalogData,
  type CatalogPair,
  type DiscountOffer,
} from './discountCatalog'
import { departmentOfLocation, sanitizeAlertDepartments } from './alertDepartments'

/** Stable identity of one discount: an issuer discounting a brand. */
export function discountPairKey(bankId: string, brandId: string): string {
  return `${bankId}::${brandId}`
}

export function parsePairKey(key: string): { bankId: string; brandId: string } | null {
  const i = key.indexOf('::')
  if (i <= 0) return null
  return { bankId: key.slice(0, i), brandId: key.slice(i + 2) }
}

/** Every (bank, brand) discount currently in the catalog. */
export function currentPairs(bankBrands: Record<string, Record<string, unknown>>): string[] {
  const out: string[] = []
  for (const [bankId, brands] of Object.entries(bankBrands ?? {})) {
    for (const brandId of Object.keys(brands ?? {})) out.push(discountPairKey(bankId, brandId))
  }
  return out
}

/** Pairs present now that were not in `seen`. Order-independent. */
export function newPairs(current: string[], seen: string[]): string[] {
  const known = new Set(seen)
  return current.filter(p => !known.has(p))
}

/** What happened to a discount since the last run. */
export type AlertEvent = 'new' | 'changed' | 'back'

export interface BankNews {
  bankId: string
  brandIds: string[]
  /** What happened to each brand's discount. Absent (the v1 shape) = every brand is 'new'. */
  events?: Record<string, AlertEvent>
  /** The moved offer's own text per brand; wins over the catalog description in the email. */
  texts?: Record<string, string>
}

const eventOf = (news: BankNews, brandId: string): AlertEvent => news.events?.[brandId] ?? 'new'

/** «nuevo», «cambió», «volvió»: the tag a line carries when the message mixes events. */
export const ALERT_EVENT_LABEL: Readonly<Record<AlertEvent, string>> = {
  new: 'nuevo',
  changed: 'cambió',
  back: 'volvió',
}

/** Push title and email subject: the v1 wording when everything is new. */
export function alertTitle(
  total: number,
  bankList: string,
  events: ReadonlySet<AlertEvent>
): string {
  const only = events.size === 0 ? 'new' : events.size === 1 ? [...events][0]! : null
  if (only === 'new') {
    return total === 1
      ? `Nuevo descuento con ${bankList}`
      : `${total} descuentos nuevos con ${bankList}`
  }
  if (only === 'changed') {
    return total === 1
      ? `Cambió un descuento con ${bankList}`
      : `Cambiaron ${total} descuentos con ${bankList}`
  }
  if (only === 'back') {
    return total === 1
      ? `Volvió un descuento con ${bankList}`
      : `Volvieron ${total} descuentos con ${bankList}`
  }
  return `Novedades en ${total} descuentos con ${bankList}`
}

/** Lines carry their event only when the message mixes events: one kind is already in the title. */
const mixed = (events: ReadonlySet<AlertEvent>): boolean => events.size > 1

/** Group fresh pairs by issuer, so one user gets one message per issuer at most. */
export function groupByBank(pairs: string[]): BankNews[] {
  const byBank = new Map<string, string[]>()
  for (const p of pairs) {
    const parsed = parsePairKey(p)
    if (!parsed) continue
    if (!byBank.has(parsed.bankId)) byBank.set(parsed.bankId, [])
    byBank.get(parsed.bankId)!.push(parsed.brandId)
  }
  return [...byBank.entries()]
    .map(([bankId, brandIds]) => ({ bankId, brandIds: brandIds.sort() }))
    .sort((a, b) => b.brandIds.length - a.brandIds.length || a.bankId.localeCompare(b.bankId))
}

/**
 * What one subscriber should be told, given the issuers THEY carry.
 *
 * Returns null when nothing they hold changed — the task must never send an empty push.
 */
export function notificationFor(
  news: BankNews[],
  userBankIds: string[],
  bankName: (bankId: string) => string,
  brandName: (brandId: string) => string,
  maxBrandsInBody = 3
): { title: string; body: string } | null {
  const mine = news.filter(n => userBankIds.includes(n.bankId) && n.brandIds.length > 0)
  if (!mine.length) return null

  const total = mine.reduce((n, x) => n + x.brandIds.length, 0)
  const banks = mine.map(m => bankName(m.bankId))
  const bankList =
    banks.length === 1
      ? banks[0]!
      : `${banks.slice(0, -1).join(', ')} y ${banks[banks.length - 1]!}`

  const events = new Set(mine.flatMap(m => m.brandIds.map(id => eventOf(m, id))))
  const tagged = mixed(events)
  const names = mine
    .flatMap(m =>
      m.brandIds.map(id => {
        const name = brandName(id)
        return name && tagged ? `${name} (${ALERT_EVENT_LABEL[eventOf(m, id)]})` : name
      })
    )
    .filter(Boolean)
  const shown = names.slice(0, maxBrandsInBody)
  const rest = names.length - shown.length
  const tail = rest > 0 ? ` y ${rest} más` : ''

  return {
    title: alertTitle(total, bankList, events),
    body: shown.length ? `${shown.join(', ')}${tail}.` : 'Abrí el mapa para verlos.',
  }
}

/**
 * Cap how much state we keep: the seen set is a dedupe ledger, not an archive. The catalog holds
 * ~1.8k pairs, so this bound is generous and still stops unbounded growth if the feed churns ids.
 */
export const MAX_SEEN_PAIRS = 20_000

export function trimSeen(pairs: string[]): string[] {
  const unique = [...new Set(pairs)]
  return unique.length > MAX_SEEN_PAIRS ? unique.slice(unique.length - MAX_SEEN_PAIRS) : unique
}

// --- Email ----------------------------------------------------------------------------------------
// The push says "3 descuentos nuevos con Itaú"; the email has room for what the person wants to
// know: WHICH stores and WHAT the discount is, in the issuer's own words.

export interface DiscountEmailItem {
  brand: string
  /** The catalog's own description of the discount (credit text, else debit). Never rewritten. */
  text: string
  /** What happened to it. Absent = 'new'. */
  event?: AlertEvent
}

export interface DiscountEmailGroup {
  bankId: string
  bankName: string
  items: DiscountEmailItem[]
  /** How many more new discounts this issuer has beyond `items`. */
  more: number
  /** Every event in this issuer's news, `more` included. Absent = only 'new'. */
  events?: AlertEvent[]
}

/** The new discounts for the issuers this subscriber carries, grouped and capped per issuer. */
export function emailGroups(
  news: BankNews[],
  userBankIds: string[],
  bankName: (bankId: string) => string,
  brandName: (brandId: string) => string,
  describe: (bankId: string, brandId: string) => string | null | undefined,
  perBank = 12
): DiscountEmailGroup[] {
  return news
    .filter(n => userBankIds.includes(n.bankId) && n.brandIds.length > 0)
    .map(n => {
      const items = n.brandIds
        .map(id => ({
          brand: brandName(id),
          text: (n.texts?.[id] ?? describe(n.bankId, id) ?? '').trim(),
          ...(n.events ? { event: eventOf(n, id) } : {}),
        }))
        .filter(item => item.brand)
        .sort((a, b) => a.brand.localeCompare(b.brand, 'es'))
      return {
        bankId: n.bankId,
        bankName: bankName(n.bankId),
        items: items.slice(0, perBank),
        more: Math.max(0, items.length - perBank),
        ...(n.events ? { events: [...new Set(items.map(i => i.event ?? 'new'))] } : {}),
      }
    })
    .filter(g => g.items.length > 0)
}

/** Bounded, single-line text out of catalog data (third-party input). */
function plainText(value: string, max = 240): string {
  const flat = value.replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
}

export const BANKOS_ALERT_PAGE = '/descuentos-con-tarjeta-uruguay'

/**
 * The email for one subscriber. Returns null when there is nothing to say (never an empty email).
 * `unsubscribeUrl` must be absolute: it goes in the body and in the List-Unsubscribe header.
 */
export function bankosAlertEmail(
  groups: DiscountEmailGroup[],
  unsubscribeUrl: string,
  origin = 'https://cambio-uruguay.com'
): { subject: string; html: string; text: string; listUnsubscribeUrl: string } | null {
  if (!groups.length) return null
  const total = groups.reduce((n, g) => n + g.items.length + g.more, 0)
  const banks = groups.map(g => g.bankName)
  const bankList =
    banks.length === 1 ? banks[0]! : `${banks.slice(0, -1).join(', ')} y ${banks.at(-1)!}`
  const events = new Set<AlertEvent>(groups.flatMap(g => g.events ?? ['new']))
  const subject = alertTitle(total, bankList, events)
  const tagged = mixed(events)
  const pageUrl = `${origin}${BANKOS_ALERT_PAGE}`
  const bankUrl = (bankId: string) => `${pageUrl}?banco=${encodeURIComponent(bankId)}`

  const only = events.size === 1 ? [...events][0] : null
  const lead =
    only === 'new'
      ? 'Aparecieron descuentos que ayer no estaban, para tarjetas que marcaste en Cambio Uruguay.'
      : only === 'changed'
        ? 'Cambiaron descuentos que ya estaban, para tarjetas que marcaste en Cambio Uruguay.'
        : only === 'back'
          ? 'Volvieron descuentos que se habían ido, para tarjetas que marcaste en Cambio Uruguay.'
          : 'Hay descuentos nuevos, que cambiaron o que volvieron, para tarjetas que marcaste en Cambio Uruguay.'
  const intro =
    `${lead} ` +
    'El texto de cada descuento es el que publica el emisor: confirmá condiciones y topes antes de pagar.'
  const blocks: EmailBlock[] = groups.flatMap((g): EmailBlock[] => [
    { type: 'heading', text: g.bankName },
    {
      type: 'list',
      items: g.items.map(i => {
        const brand = { text: plainText(i.brand, 80), strong: true }
        const tag = tagged ? ` (${ALERT_EVENT_LABEL[i.event ?? 'new']})` : ''
        return i.text ? [brand, `${tag}: ${plainText(i.text)}`] : tag ? [brand, tag] : [brand]
      }),
    },
    ...(g.more ? [{ type: 'paragraph' as const, content: `Y ${g.more} más.` }] : []),
    {
      type: 'paragraph',
      content: { text: `Ver los descuentos de ${g.bankName} en el mapa`, href: bankUrl(g.bankId) },
    },
  ])
  const { html, text } = renderEmail({
    lang: 'es',
    preheader: lead,
    title: subject,
    intro,
    blocks,
    footer: {
      reason: [
        'Recibís este correo porque activaste los avisos de descuentos nuevos en ',
        { text: 'cambio-uruguay.com', href: pageUrl },
        '.',
      ],
      unsubscribe: { href: unsubscribeUrl, label: 'Dejar de recibir estos correos' },
    },
  })

  return { subject, html, text, listUnsubscribeUrl: unsubscribeUrl }
}

/** The text a discount shows: the credit description, else the debit one. */
export function describeDiscount(entry: unknown): string | null {
  const e = (entry ?? {}) as { creditDescription?: unknown; debitDescription?: unknown }
  const credit = typeof e.creditDescription === 'string' ? e.creditDescription.trim() : ''
  const debit = typeof e.debitDescription === 'string' ? e.debitDescription.trim() : ''
  return credit || debit || null
}

// --- Offer ledger (v2) ----------------------------------------------------------------------------
// One tracked id per benefit, never two for the same benefit seen by both sources:
//   • a bank+brand pair with Tengui structured offers is tracked by THOSE offers, one id each
//     (`<bankId>~<brandId>~<offer.id>`); the Bankos text of the same pair is not a second id;
//   • a pair without structured offers is tracked per card kind from the Bankos text
//     (`<bankId>~<brandId>~bankos~c|d`).
// The fingerprint says whether a tracked benefit changed. The ledger keeps every id with its last
// fingerprint and whether it is active; an id that leaves goes inactive without a word, and its
// return is announced as "volvió".

export type AlertNamespace = 'bankos' | 'kingui'
export type AlertCardKind = 'credit' | 'debit' | 'unknown'

/** Where a tracked benefit applies, for the subscriber's department filter. */
export interface AlertPlaces {
  /** The brand has no located store: the benefit is not tied to a place and matches every filter. */
  anywhere: boolean
  /** Departments of the stores where it applies (only the ones that could be determined). */
  departments: string[]
}

export interface TrackedOffer {
  offerId: string
  bankId: string
  brandId: string
  ns: AlertNamespace
  fp: string
  kind: AlertCardKind
  /** The source's own text for the benefit, for the email. */
  text: string
  places: AlertPlaces
  /** Last day the offer is valid (YYYY-MM-DD), when the source says so. */
  ends?: string
}

/** Sorted-key JSON: the same data always hashes the same, whatever the key order it came in. */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    return `{${Object.keys(record)
      .sort()
      .map(k => `${JSON.stringify(k)}:${canonicalJson(record[k])}`)
      .join(',')}}`
  }
  return JSON.stringify(value ?? null) ?? 'null'
}

const flat = (text: unknown): string =>
  typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : ''

/** Conditions compared as a set of lines: spacing, case and order are not a change. */
function normalizedConditions(conditions: readonly unknown[] | undefined): string[] {
  return [...new Set((conditions ?? []).map(c => flat(c).toLowerCase()).filter(Boolean))].sort()
}

/**
 * Whether a structured offer changed: percentage, extra, products, card kind, days (and whether
 * they are confirmed), validity dates, conditions and branch scope. The headline is not in it: it
 * restates the same numbers in the issuer's words.
 */
export function offerFingerprint(offer: DiscountOffer): string {
  return shortHash(
    canonicalJson({
      percentage: offer.percentage ?? null,
      extra: flat(offer.extra) || null,
      products: [...(offer.productIds ?? [])].sort(),
      kind: offer.kind,
      days: offer.days ? [...offer.days].sort((a, b) => a - b) : null,
      daysConfirmed: !!offer.daysConfirmed,
      startsAt: offer.startsAt ?? null,
      endsAt: offer.endsAt ?? null,
      conditions: normalizedConditions(offer.conditions),
      branchScope: flat(offer.branchScope) || null,
    })
  )
}

/** Letters and digits only, lower case, no accents: what a reworded sentence keeps. */
const bare = (text: unknown): string =>
  flat(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/**
 * Whether a Bankos text benefit changed: its text and its days. Case, accents and punctuation are
 * not a change ("15% de descuento." edited to "15% de Descuento" tells nobody anything new).
 */
export function bankosFingerprint(text: string, availableDays: unknown): string {
  return shortHash(canonicalJson({ text: bare(text), days: availableDays ?? null }))
}

/** "2026-12-31T…" → "2026-12-31"; anything that is not a date → null. */
const dayOf = (iso: unknown): string | null =>
  typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : null

/** Card kinds a Bankos pair publishes a text for (the same rule the map uses). */
function bankosKinds(pair: CatalogPair): Array<{ kind: 'credit' | 'debit'; text: string }> {
  const out: Array<{ kind: 'credit' | 'debit'; text: string }> = []
  if (pair.hasCredit && pair.creditDescription) {
    out.push({ kind: 'credit', text: pair.creditDescription })
  }
  if (pair.hasDebit && pair.debitDescription) {
    out.push({ kind: 'debit', text: pair.debitDescription })
  }
  return out
}

/** Every benefit the merged catalog offers today, one tracked id each. Sorted by id. */
export function trackedOffers(data: CatalogData): TrackedOffer[] {
  const departmentByLocation = new Map<string, string | null>()
  const departmentOf = (locationId: string): string | null => {
    if (!departmentByLocation.has(locationId)) {
      departmentByLocation.set(locationId, departmentOfLocation(data.locations?.[locationId]))
    }
    return departmentByLocation.get(locationId)!
  }
  const departmentsOf = (ids: readonly string[]): string[] =>
    [...new Set(ids.map(departmentOf).filter((d): d is string => !!d))].sort()
  const brandPlaces = new Map<string, AlertPlaces>()
  const placesOfBrand = (brandId: string): AlertPlaces => {
    let places = brandPlaces.get(brandId)
    if (!places) {
      const located = (data.brandLocations?.[brandId] ?? []).filter(id =>
        Array.isArray(data.locations?.[id]?.location?.coordinates)
      )
      places = located.length
        ? { anywhere: false, departments: departmentsOf(located) }
        : { anywhere: true, departments: [] }
      brandPlaces.set(brandId, places)
    }
    return places
  }
  /** A scoped benefit applies at those stores only; none resolved = tied to no known place. */
  const placesOf = (brandId: string, only: readonly string[] | undefined): AlertPlaces =>
    only ? { anywhere: false, departments: departmentsOf(only) } : placesOfBrand(brandId)

  const out: TrackedOffer[] = []
  for (const [bankId, brands] of Object.entries(data.bankBrands ?? {})) {
    for (const [brandId, pair] of Object.entries(brands ?? {})) {
      if (!pair) continue
      if (pair.offers?.length) {
        for (const offer of pair.offers) {
          out.push({
            offerId: `${bankId}~${brandId}~${offer.id}`,
            bankId,
            brandId,
            ns: 'kingui',
            fp: offerFingerprint(offer),
            kind: offer.kind,
            text: flat(offer.text) || flat(offer.cardLabel),
            places: placesOf(brandId, offer.locationIds ?? pair.onlyLocationIds),
            ...(dayOf(offer.endsAt) ? { ends: dayOf(offer.endsAt)! } : {}),
          })
        }
        continue
      }
      for (const { kind, text } of bankosKinds(pair)) {
        out.push({
          offerId: `${bankId}~${brandId}~bankos~${kind[0]}`,
          bankId,
          brandId,
          ns: 'bankos',
          fp: bankosFingerprint(text, pair.availableDays),
          kind,
          text: flat(text),
          places: placesOf(brandId, pair.onlyLocationIds),
        })
      }
    }
  }
  return out.sort((a, b) => (a.offerId < b.offerId ? -1 : a.offerId > b.offerId ? 1 : 0))
}

/** How many bank+brand pairs the Bankos side brings (a pair only Tengui publishes is not one). */
export function bankosPairCount(data: CatalogData): number {
  let n = 0
  for (const brands of Object.values(data.bankBrands ?? {})) {
    for (const pair of Object.values(brands ?? {})) if (pair && pair.source !== 'kingui') n++
  }
  return n
}

/**
 * Whether Tengui's half is in the catalog this run: its source answered (`ok`, or `stale`, which is
 * still served) AND some pair carries its offers. Anything else is an outage for the alerts.
 */
export function kinguiPresent(state: string | null | undefined, data: CatalogData): boolean {
  if (state !== 'ok' && state !== 'stale') return false
  for (const brands of Object.values(data.bankBrands ?? {})) {
    for (const pair of Object.values(brands ?? {})) if (pair?.offers?.length) return true
  }
  return false
}

export interface AlertLedgerEntry {
  offerId: string
  bankId: string
  brandId: string
  ns: AlertNamespace
  fp: string
  active: boolean
  /** Last day (YYYY-MM-DD, Montevideo) the id was active. Trims old inactive ids. */
  seen: string
  /**
   * Last day the offer was valid, as the source said when it was last seen. An id that leaves
   * AFTER this day expired on schedule: it does not count against the thin-run guard.
   */
  ends?: string
}

export interface AlertLedger {
  entries: AlertLedgerEntry[]
  /** Tengui's half was present at least once: before that, its pairs are seeded, not announced. */
  kinguiSeeded: boolean
}

export interface OfferMove {
  event: AlertEvent
  offerId: string
  bankId: string
  brandId: string
  kind: AlertCardKind
  text: string
  places: AlertPlaces
}

/** An inactive id is kept this long, so its return reads as "volvió" and not as "nuevo". */
export const INACTIVE_MAX_DAYS = 180
/** And at most this many inactive ids (the most recently seen win). ~200 bytes each in Mongo. */
export const MAX_INACTIVE_OFFERS = 20_000
/** A run whose active set is below this share of the ledger's is a broken read, not news. */
export const THIN_RUN_SHARE = 0.6

const dayNumber = (day: string): number => {
  const [y, m, d] = day.split('-').map(Number)
  return Date.UTC(y!, (m ?? 1) - 1, d ?? 1) / 86_400_000
}

/** Drop inactive ids older than {@link INACTIVE_MAX_DAYS} and beyond {@link MAX_INACTIVE_OFFERS}. */
export function trimLedger(
  entries: readonly AlertLedgerEntry[],
  today: string,
  maxDays = INACTIVE_MAX_DAYS,
  maxInactive = MAX_INACTIVE_OFFERS
): AlertLedgerEntry[] {
  const now = dayNumber(today)
  const active = entries.filter(e => e.active)
  const inactive = entries
    .filter(
      e => !e.active && Number.isFinite(dayNumber(e.seen)) && now - dayNumber(e.seen) <= maxDays
    )
    .sort((a, b) =>
      a.seen === b.seen ? (a.offerId < b.offerId ? -1 : 1) : a.seen < b.seen ? 1 : -1
    )
    .slice(0, maxInactive)
  return [...active, ...inactive]
}

/** The ledger as read from Mongo (a Mixed field): anything malformed is dropped, not trusted. */
export function readLedger(doc: unknown): AlertLedger | null {
  const raw = doc as { entries?: unknown; kinguiSeeded?: unknown } | null | undefined
  if (!raw || !Array.isArray(raw.entries)) return null
  const entries = raw.entries.filter(
    (e): e is AlertLedgerEntry =>
      !!e &&
      typeof e.offerId === 'string' &&
      typeof e.bankId === 'string' &&
      typeof e.brandId === 'string' &&
      (e.ns === 'bankos' || e.ns === 'kingui') &&
      typeof e.fp === 'string' &&
      typeof e.active === 'boolean' &&
      typeof e.seen === 'string' &&
      (e.ends === undefined || typeof e.ends === 'string')
  )
  return { entries, kinguiSeeded: raw.kinguiSeeded === true }
}

export type LedgerDiff =
  | { status: 'seeded'; ledger: AlertLedger; tracked: number }
  | { status: 'thin'; current: number; previous: number }
  | {
      status: 'ok'
      ledger: AlertLedger
      moves: OfferMove[]
      /** Ids gone inactive this run (never announced). */
      inactivated: number
      /** Pairs seeded in silence: a namespace flip, or Tengui's half seen for the first time. */
      reseeded: number
      /** Pairs left untouched because their source is out this run. */
      held: number
    }

const PAIR_SEP = '\u0000'

/**
 * Today's tracked benefits against the ledger.
 *
 * - No ledger: seed everything, announce nothing.
 * - Per bank+brand pair: an id not in the ledger is 'new' ('back' when the pair as a whole was gone
 *   and returns under the other source); an inactive id that is here again is 'back'; an active id
 *   with another fingerprint is 'changed' (A→B→A is two changes); an id that is not here goes
 *   inactive, silently.
 * - A pair that switches source (Bankos text ↔ Tengui offers) is the same benefit seen by another
 *   source: re-seeded in silence.
 * - Tengui out (`kinguiPresent` false): every pair the ledger tracks under Tengui is left exactly
 *   as it is, so neither the outage nor the return reads as removals or reappearances.
 * - A run whose active set is below {@link THIN_RUN_SHARE} of the ledger's, over the pairs it
 *   diffs, returns 'thin' and must not be written. Ledger ids whose offer already passed its end
 *   date are not counted: leaving on schedule is not a broken read.
 */
export function diffAlertLedger(
  current: readonly TrackedOffer[],
  ledger: AlertLedger | null,
  options: { today: string; kinguiPresent: boolean; minShare?: number }
): LedgerDiff {
  const { today } = options
  const asEntry = (o: TrackedOffer): AlertLedgerEntry => ({
    offerId: o.offerId,
    bankId: o.bankId,
    brandId: o.brandId,
    ns: o.ns,
    fp: o.fp,
    active: true,
    seen: today,
    ...(o.ends ? { ends: o.ends } : {}),
  })
  if (!ledger) {
    return {
      status: 'seeded',
      ledger: { entries: current.map(asEntry), kinguiSeeded: options.kinguiPresent },
      tracked: current.length,
    }
  }

  const pairOf = (x: { bankId: string; brandId: string }) => `${x.bankId}${PAIR_SEP}${x.brandId}`
  const byPair = new Map<string, { now: TrackedOffer[]; before: AlertLedgerEntry[] }>()
  const slot = (key: string) => {
    let s = byPair.get(key)
    if (!s) byPair.set(key, (s = { now: [], before: [] }))
    return s
  }
  for (const o of current) slot(pairOf(o)).now.push(o)
  for (const e of ledger.entries) slot(pairOf(e)).before.push(e)

  const entries: AlertLedgerEntry[] = []
  const moves: OfferMove[] = []
  let inactivated = 0
  let reseeded = 0
  let held = 0
  let currentCount = 0
  let previousCount = 0

  for (const { now, before } of byPair.values()) {
    const active = before.filter(e => e.active)
    const latest = [...before].sort((a, b) => (a.seen < b.seen ? 1 : a.seen > b.seen ? -1 : 0))[0]
    const ledgerNs = active[0]?.ns ?? latest?.ns ?? null
    if (!options.kinguiPresent && ledgerNs === 'kingui') {
      entries.push(...before)
      held++
      continue
    }
    currentCount += now.length
    // An offer past its own end date was due to leave: half the catalog ends on the last day of
    // the month, and counting those would freeze the alerts on the 1st (thin → nothing written →
    // thin again, forever).
    previousCount += active.filter(e => !e.ends || e.ends >= today).length

    const currentNs = now[0]?.ns ?? null
    const firstKingui = options.kinguiPresent && !ledger.kinguiSeeded && currentNs === 'kingui'
    const flipped = active.length > 0 && !!currentNs && currentNs !== active[0]!.ns
    const silent = firstKingui || flipped
    if (silent && now.length) reseeded++

    const known = new Map(before.map(e => [e.offerId, e]))
    const pairWasGone = active.length === 0 && before.length > 0
    for (const o of now) {
      const prev = known.get(o.offerId)
      known.delete(o.offerId)
      entries.push(asEntry(o))
      if (silent) continue
      const event: AlertEvent | null = !prev
        ? pairWasGone
          ? 'back'
          : 'new'
        : !prev.active
          ? 'back'
          : prev.fp !== o.fp
            ? 'changed'
            : null
      if (event) {
        moves.push({
          event,
          offerId: o.offerId,
          bankId: o.bankId,
          brandId: o.brandId,
          kind: o.kind,
          text: o.text,
          places: o.places,
        })
      }
    }
    for (const rest of known.values()) {
      if (rest.active) inactivated++
      entries.push(rest.active ? { ...rest, active: false } : rest)
    }
  }

  const minShare = options.minShare ?? THIN_RUN_SHARE
  if (previousCount > 0 && currentCount < minShare * previousCount) {
    return { status: 'thin', current: currentCount, previous: previousCount }
  }
  return {
    status: 'ok',
    ledger: {
      entries: trimLedger(entries, today),
      kinguiSeeded: ledger.kinguiSeeded || options.kinguiPresent,
    },
    moves,
    inactivated,
    reseeded,
    held,
  }
}

// --- Who hears about which move -------------------------------------------------------------------

/** A credit benefit needs a credit card of that issuer; an unconfirmed one, either card. */
export function cardKindMatches(
  kind: AlertCardKind,
  held: ReadonlySet<'credit' | 'debit'> | undefined
): boolean {
  if (!held?.size) return false
  return kind === 'unknown' ? true : held.has(kind)
}

/** Empty filter = all of Uruguay. A benefit with no located store matches every filter. */
export function placesMatch(places: AlertPlaces, departments: readonly string[]): boolean {
  if (!departments.length || places.anywhere) return true
  return places.departments.some(d => departments.includes(d))
}

const EVENT_RANK: Readonly<Record<AlertEvent, number>> = { new: 0, back: 1, changed: 2 }

/** Said in the email when the source does not tell credit from debit. */
export const UNCONFIRMED_KIND_NOTE = '(sin confirmar si es con crédito o débito)'

/**
 * The news one subscriber gets: only moves for a card kind they hold, in a department they chose,
 * and at most ONE line per bank+brand — the strongest event of that pair (new > back > changed),
 * however many of its offers moved.
 */
export function newsForSubscriber(
  moves: readonly OfferMove[],
  subscriber: { cards?: readonly string[] | null; alertDepartments?: unknown }
): BankNews[] {
  const held = new Map<string, Set<'credit' | 'debit'>>()
  for (const id of subscriber.cards ?? []) {
    const card = BANKOS_CARD_BY_ID[id]
    if (!card) continue
    const set = held.get(card.bankId) ?? new Set<'credit' | 'debit'>()
    set.add(card.type)
    held.set(card.bankId, set)
  }
  const departments = sanitizeAlertDepartments(subscriber.alertDepartments)

  const best = new Map<string, OfferMove>()
  for (const move of moves) {
    if (!cardKindMatches(move.kind, held.get(move.bankId))) continue
    if (!placesMatch(move.places, departments)) continue
    const key = discountPairKey(move.bankId, move.brandId)
    const current = best.get(key)
    if (
      !current ||
      EVENT_RANK[move.event] < EVENT_RANK[current.event] ||
      (EVENT_RANK[move.event] === EVENT_RANK[current.event] && move.offerId < current.offerId)
    ) {
      best.set(key, move)
    }
  }

  return groupByBank([...best.keys()]).map(group => {
    const events: Record<string, AlertEvent> = {}
    const texts: Record<string, string> = {}
    for (const brandId of group.brandIds) {
      const move = best.get(discountPairKey(group.bankId, brandId))!
      events[brandId] = move.event
      if (move.text) {
        texts[brandId] =
          move.kind === 'unknown' ? `${move.text} ${UNCONFIRMED_KIND_NOTE}` : move.text
      }
    }
    return { ...group, events, texts }
  })
}
