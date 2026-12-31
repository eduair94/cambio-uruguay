import { createHash, randomBytes } from 'node:crypto'
import { createError, setResponseHeader, type H3Event } from 'h3'
import { RentalAlertModel, type RentalAlertDoc } from '../models/RentalAlert'
import { RentalAlertQuotaModel } from '../models/RentalAlertQuota'
import { RentalAlertOutboxModel } from '../models/RentalAlertOutbox'
import { withRentalAlertLease } from './rentalAlertLease'
import { prepareRentalAlertBaseline } from './rentalAlertIndex'
import { rentalAlertError, type RentalAlertUser } from './rentalAlertAuth'
import {
  RENTAL_ALERT_KINDS,
  RENTAL_ALERT_LIMIT,
  RENTAL_ALERT_OWN_LIMIT,
  normalizeRentalAlertFilters,
  rentalAlertFiltersCurrent,
  rentalAlertLimit,
  rentalAlertOfUrl,
  rentalAlertRecord,
  rentalAlertSearchUrl,
  rentalAlertSignature,
  type RentalAlertChannels,
  type RentalAlertFilters,
  type RentalAlertKind,
  type RentalAlertSubscription,
  type RentalAlertLocale,
} from '../../utils/rentalAlerts'
import { kindSupportsPriceDrops } from '../../utils/listingAlerts'
import { LISTING_WATCH_LIMIT } from '../../utils/listingWatch'
import { RentalAlertValidationError } from '../../utils/alertErrors'
import { LEAD_ALERT_LIMITS, leadAlertLimit } from '../../utils/leadAlerts'
import { leadAlertTier } from './leadAlertAccess'
import { tierAtLeast } from '../../utils/adFree'

export const rentalAlertPublicProjection = {
  _id: 1,
  kind: 1,
  name: 1,
  filters: 1,
  channels: 1,
  frequency: 1,
  priceDrops: 1,
  active: 1,
  locale: 1,
  createdAt: 1,
  updatedAt: 1,
  lastNotifiedAt: 1,
} as const

/** Explicit nested projection: credentials, recipient addresses and delivery ledgers stay private. */
export function publicRentalAlert(row: RentalAlertDoc): RentalAlertSubscription {
  // An outdated alert is still listed (with what was stored) so it can be seen and deleted;
  // throwing here used to fail the whole account list.
  const current = rentalAlertFiltersCurrent(row.kind, row.filters)
  const filters = current
    ? normalizeRentalAlertFilters(row.kind, row.filters ?? {})
    : storedFilters(row.filters)
  const locale = row.locale === 'en' || row.locale === 'pt' ? row.locale : 'es'
  return {
    id: String(row._id),
    kind: row.kind,
    name: row.name,
    filters,
    channels: { push: row.channels.push === true, email: row.channels.email === true },
    frequency: row.frequency,
    priceDrops: row.priceDrops === true && kindSupportsPriceDrops(row.kind),
    filtersOutdated: !current,
    active: row.active === true,
    locale,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
    lastNotifiedAt: row.lastNotifiedAt ? new Date(row.lastNotifiedAt).toISOString() : null,
    searchUrl: rentalAlertSearchUrl({ kind: row.kind, filters, locale }),
  }
}

function storedFilters(input: unknown): RentalAlertFilters {
  if (!rentalAlertRecord(input)) return {}
  return Object.fromEntries(
    Object.entries(input)
      .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
      .slice(0, 50)
      .map(([key, value]) => [key.slice(0, 40), value.slice(0, 200)])
  )
}

export async function rentalAlertRequest<T>(
  event: H3Event,
  callback: () => Promise<T>
): Promise<T> {
  setResponseHeader(event, 'cache-control', 'no-store, max-age=0')
  setResponseHeader(event, 'x-robots-tag', 'noindex')
  setResponseHeader(event, 'referrer-policy', 'no-referrer')
  try {
    return await callback()
  } catch (error) {
    if (error instanceof RentalAlertValidationError)
      throw createError({ statusCode: 400, statusMessage: error.code, data: { code: error.code } })
    const known = error as { statusCode?: number; data?: { code?: string } }
    const statusCode =
      known.statusCode && known.statusCode >= 400 && known.statusCode < 600 ? known.statusCode : 503
    const code =
      known.data?.code || (statusCode === 400 ? 'invalid_alert' : 'temporarily_unavailable')
    throw createError({ statusCode, statusMessage: code, data: { code } })
  }
}

function bodyRecord(body: unknown, fields: string[]): Record<string, unknown> {
  if (
    !rentalAlertRecord(body) ||
    JSON.stringify(body).length > 16000 ||
    Object.keys(body).some(key => !fields.includes(key))
  )
    throw rentalAlertError('invalid_alert')
  return body
}

function channelsValue(input: unknown): RentalAlertChannels {
  if (
    !rentalAlertRecord(input) ||
    Object.keys(input).some(key => !['push', 'email'].includes(key)) ||
    typeof input.push !== 'boolean' ||
    typeof input.email !== 'boolean'
  )
    throw rentalAlertError('invalid_alert')
  return { push: input.push, email: input.email }
}

function requireChannels(user: RentalAlertUser, channels: RentalAlertChannels): void {
  const caps = user.capabilities
  if (!caps.accountEligible) throw rentalAlertError('account_required', 403)
  if (!channels.push && !channels.email) throw rentalAlertError('invalid_alert')
  if (channels.email && !caps.emailAvailable) throw rentalAlertError('email_unavailable', 503)
  if (channels.email && !caps.emailVerified) throw rentalAlertError('email_unverified', 409)
  if (channels.push && !caps.pushAvailable) throw rentalAlertError('push_unavailable', 503)
  if (channels.push && !caps.pushRegistered) throw rentalAlertError('push_not_registered', 409)
}

function nameValue(value: unknown, fallback: string): string {
  if (value === undefined) return fallback
  if (typeof value === 'string' && !value.trim()) return fallback
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.trim().length > 80 ||
    [...value].some(character => character.charCodeAt(0) < 32)
  )
    throw rentalAlertError('invalid_alert')
  return value.trim()
}

function frequencyValue(value: unknown): 'hourly' | 'daily' {
  if (value !== 'hourly' && value !== 'daily') throw rentalAlertError('invalid_alert')
  return value
}

/**
 * A sale is news for an hour, not for a day: a watch is always hourly, whatever is asked. A contact
 * list is worked once a day: a lead search is always daily.
 */
function kindFrequency(kind: RentalAlertKind, value: unknown): 'hourly' | 'daily' {
  if (kind === 'listing-watch') return 'hourly'
  return kind === 'lead-search' ? 'daily' : frequencyValue(value)
}

const DEFAULT_NAMES: Record<RentalAlertKind, Record<RentalAlertLocale, string>> = {
  'rental-search': { es: 'Nuevos alquileres', en: 'New rentals', pt: 'Novos aluguéis' },
  'rental-opportunity': {
    es: 'Oportunidades de alquiler',
    en: 'Rental opportunities',
    pt: 'Oportunidades de aluguel',
  },
  'car-search': { es: 'Autos usados', en: 'Used cars', pt: 'Carros usados' },
  'moto-search': { es: 'Motos usadas', en: 'Used motorcycles', pt: 'Motos usadas' },
  'sale-search': { es: 'Viviendas en venta', en: 'Homes for sale', pt: 'Imóveis à venda' },
  'part-search': { es: 'Repuestos de autos', en: 'Car parts', pt: 'Peças de carro' },
  'computer-search': { es: 'Computadoras usadas', en: 'Used computers', pt: 'Computadores usados' },
  'pcpart-search': { es: 'Componentes de PC', en: 'PC components', pt: 'Componentes de PC' },
  'home-search': { es: 'Productos para la casa', en: 'Home products', pt: 'Produtos para a casa' },
  'mobility-search': {
    es: 'Monopatines o bicicletas eléctricas',
    en: 'Electric scooters or bikes',
    pt: 'Patinetes ou bicicletas elétricas',
  },
  'mower-search': { es: 'Cortadoras de césped', en: 'Lawn mowers', pt: 'Cortadores de grama' },
  'solar-search': { es: 'Equipos solares', en: 'Solar equipment', pt: 'Equipamentos solares' },
  'container-search': {
    es: 'Contenedores y casas contenedor',
    en: 'Containers and container homes',
    pt: 'Contêineres e casas contêiner',
  },
  'tech-search': {
    es: 'Consolas, tablets y monitores',
    en: 'Consoles, tablets and monitors',
    pt: 'Consoles, tablets e monitores',
  },
  'listing-watch': {
    es: 'Aviso que seguís',
    en: 'Listing you follow',
    pt: 'Anúncio que você segue',
  },
  'lead-search': {
    es: 'Contactos nuevos',
    en: 'New contacts',
    pt: 'Novos contatos',
  },
}
function defaultName(kind: RentalAlertKind, locale: RentalAlertLocale): string {
  return DEFAULT_NAMES[kind][locale]
}

/** Optional on input; an opportunity has no own price to fall from, so it is always off there. */
function priceDropsValue(kind: RentalAlertKind, value: unknown, fallback: boolean): boolean {
  if (value === undefined) return fallback && kindSupportsPriceDrops(kind)
  if (typeof value !== 'boolean') throw rentalAlertError('invalid_alert')
  return value && kindSupportsPriceDrops(kind)
}

export async function listRentalAlertSubscriptions(user: RentalAlertUser) {
  const items = await RentalAlertModel.find({ uid: user.uid })
    .select(rentalAlertPublicProjection)
    .sort({ createdAt: -1 })
    .limit(RENTAL_ALERT_LIMIT + LISTING_WATCH_LIMIT + LEAD_ALERT_LIMITS.empresa)
    .lean()
  return {
    items: items.map(publicRentalAlert),
    capabilities: user.capabilities,
    limit: RENTAL_ALERT_LIMIT,
  }
}

/** What to follow: a kind with its filters, or the address of the page with its filters on. */
function askedAlert(body: Record<string, unknown>): { kind: RentalAlertKind; filters: unknown } {
  const byUrl = body.searchUrl !== undefined
  if (byUrl && (body.kind !== undefined || body.filters !== undefined))
    throw rentalAlertError('invalid_alert')
  const asked = byUrl ? rentalAlertOfUrl(body.searchUrl) : body
  const kind = asked?.kind as RentalAlertKind
  if (!asked || !RENTAL_ALERT_KINDS.includes(kind)) throw rentalAlertError('invalid_alert')
  return { kind, filters: asked.filters }
}

export async function createRentalAlertSubscription(user: RentalAlertUser, input: unknown) {
  const body = bodyRecord(input, [
    'kind',
    'name',
    'filters',
    'channels',
    'frequency',
    'locale',
    'priceDrops',
    'searchUrl',
  ])
  const { kind, filters: asked } = askedAlert(body)
  const priceDrops = priceDropsValue(kind, body.priceDrops, false)
  const filters = normalizeRentalAlertFilters(kind, asked)
  const channels = channelsValue(body.channels)
  requireChannels(user, channels)
  const frequency = kindFrequency(kind, body.frequency)
  if (body.locale !== undefined && !['es', 'en', 'pt'].includes(String(body.locale)))
    throw rentalAlertError('invalid_alert')
  const locale: RentalAlertLocale =
    body.locale === 'en' || body.locale === 'pt' ? body.locale : 'es'
  const name = nameValue(body.name, defaultName(kind, locale))
  // The lead desks' saved search is what the donation pays for, and its limit grows with Empresa.
  const leadTier =
    kind === 'lead-search'
      ? await leadAlertTier(user.uid, {
          email: user.capabilities.email,
          emailVerified: user.capabilities.emailVerified,
        })
      : null
  if (leadTier && !tierAtLeast(leadTier, 'completo'))
    throw rentalAlertError('donation_required', 403)
  const fingerprint = createHash('sha256').update(rentalAlertSignature(kind, filters)).digest('hex')
  return withRentalAlertLease(`uid:${user.uid}`, async assertOwned => {
    const existing = await RentalAlertModel.findOne({ uid: user.uid, fingerprint }).lean()
    if (existing) return { item: publicRentalAlert(existing), alreadyExists: true }
    // Watches and lead searches have their own limits; the searches keep counting the other kinds.
    const sameLimit = RENTAL_ALERT_OWN_LIMIT.includes(kind)
      ? { uid: user.uid, kind }
      : { uid: user.uid, kind: { $nin: [...RENTAL_ALERT_OWN_LIMIT] } }
    const limit = leadTier ? leadAlertLimit(leadTier) : rentalAlertLimit(kind)
    if ((await RentalAlertModel.countDocuments(sameLimit)) >= limit)
      throw rentalAlertError('limit_reached', 409)
    const now = Date.now()
    const quota = await RentalAlertQuotaModel.findOneAndUpdate(
      { _id: `${user.uid}:${Math.floor(now / 60000)}` },
      { $inc: { attempts: 1 }, $setOnInsert: { expiresAt: new Date(now + 180000) } },
      { upsert: true, returnDocument: 'after' }
    ).lean()
    if ((quota?.attempts || 0) > 10) throw rentalAlertError('too_many_requests', 429)
    const startsAt = await prepareRentalAlertBaseline(kind)
    await assertOwned()
    const row = await RentalAlertModel.create({
      uid: user.uid,
      kind,
      name,
      filters,
      fingerprint,
      channels,
      frequency,
      priceDrops,
      locale,
      active: true,
      startsAt,
      revision: 1,
      cursorAt: null,
      cursorId: '',
      emailAddress: channels.email ? user.capabilities.email : null,
      unsubscribeToken: randomBytes(32).toString('hex'),
    })
    return { item: publicRentalAlert(row), alreadyExists: false }
  })
}

function requireId(id: string | undefined): string {
  if (!id || !/^[a-f\d]{24}$/i.test(id)) throw rentalAlertError('not_found', 404)
  return id
}

export async function updateRentalAlertSubscription(
  user: RentalAlertUser,
  id: string | undefined,
  input: unknown
) {
  const key = requireId(id)
  const body = bodyRecord(input, ['active', 'channels', 'frequency', 'name', 'priceDrops'])
  if (!Object.keys(body).length || (body.active !== undefined && typeof body.active !== 'boolean'))
    throw rentalAlertError('invalid_alert')
  return withRentalAlertLease(`uid:${user.uid}`, async assertOwned => {
    const row = await RentalAlertModel.findOne({ _id: key, uid: user.uid }).lean()
    if (!row) throw rentalAlertError('not_found', 404)
    const channels = body.channels === undefined ? row.channels : channelsValue(body.channels)
    let active = body.active === undefined ? row.active : body.active === true
    if (!channels.push && !channels.email) {
      if (body.active === true) throw rentalAlertError('invalid_alert')
      active = false
    }
    const enabling = {
      push: channels.push && !row.channels.push,
      email: channels.email && !row.channels.email,
    }
    const reactivating = !row.active && active
    // Removing consent must work even when the remaining channel is unavailable.
    // Existing pending work for that remaining channel keeps its original boundary.
    if (reactivating) requireChannels(user, channels)
    else if (enabling.push || enabling.email) requireChannels(user, enabling)
    const priceDrops = priceDropsValue(row.kind, body.priceDrops, row.priceDrops === true)
    // Drops seen before consent must not arrive later. Only the drops get a boundary: resetting
    // the cursor would also skip the new adverts this subscription has not read yet.
    const enablingDrops = priceDrops && row.priceDrops !== true
    const patch: Record<string, unknown> = {
      name: nameValue(body.name, row.name),
      frequency:
        row.kind === 'listing-watch' || row.kind === 'lead-search'
          ? kindFrequency(row.kind, body.frequency)
          : body.frequency === undefined
            ? row.frequency
            : frequencyValue(body.frequency),
      active,
      channels,
      priceDrops,
    }
    if (enablingDrops) patch.priceDropsFrom = await prepareRentalAlertBaseline(row.kind)
    if (reactivating || enabling.push || enabling.email) {
      patch.startsAt = await prepareRentalAlertBaseline(row.kind)
      patch.cursorAt = null
      patch.cursorId = ''
    }
    if (!channels.email) patch.emailAddress = null
    if (enabling.email || (reactivating && channels.email)) {
      patch.emailAddress = user.capabilities.email
      patch.unsubscribeToken = randomBytes(32).toString('hex')
    }
    if (active !== row.active || enabling.push || enabling.email) patch.revision = row.revision + 1
    await assertOwned()
    const updated = await RentalAlertModel.findOneAndUpdate(
      { _id: key, uid: user.uid, revision: row.revision },
      { $set: patch },
      { returnDocument: 'after' }
    ).lean()
    if (!updated) throw rentalAlertError('temporarily_unavailable', 503)
    return { item: publicRentalAlert(updated) }
  })
}

export async function deleteRentalAlertSubscription(user: RentalAlertUser, id: string | undefined) {
  const key = requireId(id)
  return withRentalAlertLease(`uid:${user.uid}`, async assertOwned => {
    await assertOwned()
    const { deletedCount } = await RentalAlertModel.deleteOne({ _id: key, uid: user.uid })
    await RentalAlertOutboxModel.deleteMany({ alertId: key, uid: user.uid })
    return { ok: true, deleted: deletedCount }
  })
}
