/**
 * «Avisarme si se vende»: one advert of Facebook Marketplace that someone follows, as a kind of the
 * alert engine (`listing-watch`, docs/app/RENTAL_ALERTS.md). It is not a search: its filters are
 * the advert's id, the directory it was seen in and what the person saw then (title, price, photo),
 * so the notice can name it after the directory dropped it. The job `currency-fb-photos` reads
 * `rentalalerts` back to re-read watched adverts daily (classes/fbphotos/store.ts
 * `loadWatchedItemIds`): `item` must stay a digit string.
 */
import { RentalAlertValidationError } from './alertErrors'
import { FB_ITEM_ID, type FacebookItemState } from './facebookItem'

/** Per account, apart from the twenty saved searches: following an advert is a cheap gesture. */
export const LISTING_WATCH_LIMIT = 60
export const LISTING_WATCH_TITLE_MAX = 120

/** The directories that list Facebook adverts, by the name the watch stores. */
export const LISTING_WATCH_FEEDS: Record<string, string> = {
  autos: '/autos-usados-uruguay',
  motos: '/motos-usadas-uruguay',
  computadoras: '/computadoras-usadas-uruguay',
  cortadoras: '/cortadoras-de-cesped-uruguay',
  'casas-contenedor': '/casas-contenedor-uruguay',
  contenedores: '/contenedores-uruguay',
  equipar: '/equipar-casa-uruguay/productos',
  monopatines: '/monopatines-electricos-uruguay',
  bicicletas: '/bicicletas-electricas-uruguay',
  'tecnologia-consola': '/consolas-uruguay',
  'tecnologia-tablet': '/tablets-uruguay',
  'tecnologia-monitor': '/monitores-uruguay',
  'tecnologia-smartwatch': '/smartwatches-uruguay',
  'tecnologia-ereader': '/lectores-de-libros-uruguay',
  'tecnologia-proyector': '/proyectores-uruguay',
  'tecnologia-cuatriciclo': '/cuatriciclos-uruguay',
}

/** Only these notify: a pause says nothing about whether the advert can still be bought. */
export type ListingWatchState = Extract<FacebookItemState, 'sold' | 'reserved'>
export const LISTING_WATCH_STATES: readonly ListingWatchState[] = ['sold', 'reserved']

export interface ListingWatchFilters {
  item: string
  feed: string
  title: string
  /** The asking price when the person started following it: digits, or '' if unknown. */
  amount: string
  currency: 'UYU' | 'USD' | ''
  picture: string
}

const FIELDS = ['item', 'feed', 'title', 'amount', 'currency', 'picture'] as const
const HTTPS_URL = /^https:\/\/[^\s"'<>\\]{1,1000}$/

function field(input: Record<string, unknown>, key: string): string {
  const value = input[key]
  if (value === undefined || value === null) return ''
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0) return String(value)
  if (typeof value !== 'string') throw new RentalAlertValidationError('invalid_alert')
  return value.trim()
}

/**
 * Plain text, collapsed and capped by code point: cutting by UTF-16 unit would leave half an emoji.
 * Idempotent, so a stored watch normalises to itself (`rentalAlertFiltersCurrent`).
 */
function titleText(value: string): string {
  const flat = value
    // eslint-disable-next-line no-control-regex -- strip control characters from a client-sent title
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return Array.from(flat).slice(0, LISTING_WATCH_TITLE_MAX).join('').trim()
}

function httpsUrl(value: string): boolean {
  if (!HTTPS_URL.test(value)) return false
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

/** Rejects anything it cannot store as is instead of guessing: the filters come from the browser. */
export function normalizeListingWatchFilters(input: unknown): ListingWatchFilters {
  if (input === null || typeof input !== 'object' || Array.isArray(input))
    throw new RentalAlertValidationError('invalid_alert')
  const record = input as Record<string, unknown>
  if (Object.keys(record).some(key => !(FIELDS as readonly string[]).includes(key)))
    throw new RentalAlertValidationError('unsupported_filter')
  // The id is a string on purpose: a number this long loses digits, and the job matches strings.
  if (typeof record.item !== 'string' || !FB_ITEM_ID.test(record.item.trim()))
    throw new RentalAlertValidationError('invalid_alert')
  const feed = field(record, 'feed')
  if (!Object.hasOwn(LISTING_WATCH_FEEDS, feed))
    throw new RentalAlertValidationError('unsupported_filter')
  const amount = field(record, 'amount')
  if (amount && !/^\d{1,12}$/.test(amount)) throw new RentalAlertValidationError('invalid_alert')
  const currency = field(record, 'currency')
  if (currency !== '' && currency !== 'UYU' && currency !== 'USD')
    throw new RentalAlertValidationError('invalid_alert')
  const picture = field(record, 'picture')
  if (picture && !httpsUrl(picture)) throw new RentalAlertValidationError('invalid_alert')
  return {
    item: record.item.trim(),
    feed,
    title: titleText(field(record, 'title')),
    amount,
    currency,
    picture,
  }
}

/** A directory the watch knows how to point back to (the key it stores in `filters.feed`). */
export function isListingWatchFeed(feed: unknown): feed is string {
  return typeof feed === 'string' && Object.hasOwn(LISTING_WATCH_FEEDS, feed)
}

/**
 * What the quick view hands to `useRentalAlerts().begin('listing-watch', …)`. Never throws: a price
 * that is not a whole number of pesos or dollars, or a photo that is not https, is left out rather
 * than turned into an alert the dialog could not save (the server normalises again on save).
 */
export function buildListingWatchFilters(input: {
  item: string
  feed: string
  title: string
  price?: { amount: number; currency: string } | null
  picture?: string | null
}): Record<keyof ListingWatchFilters, string> {
  const amount = input.price ? Math.round(input.price.amount) : 0
  const priced =
    amount > 0 &&
    amount < 1e12 &&
    (input.price?.currency === 'UYU' || input.price?.currency === 'USD')
  return {
    item: input.item,
    feed: input.feed,
    title: input.title,
    amount: priced ? String(amount) : '',
    currency: priced ? (input.price!.currency as 'UYU' | 'USD') : '',
    picture: input.picture && httpsUrl(input.picture) ? input.picture : '',
  }
}

/**
 * What a followed advert says about itself, as the chips of the alert summary: its title, the price
 * it had when the person started following it, and the directory (named by the caller, who has the
 * translations).
 */
export function listingWatchChips(
  filters: Record<string, unknown>,
  locale: string,
  feedLabel: string
): string[] {
  const title = typeof filters.title === 'string' ? filters.title.trim() : ''
  const amount =
    typeof filters.amount === 'string' && /^\d{1,12}$/.test(filters.amount)
      ? Number(filters.amount)
      : 0
  const lang = locale.startsWith('en') ? 'en-US' : locale.startsWith('pt') ? 'pt-BR' : 'es-UY'
  const price =
    amount > 0 && (filters.currency === 'UYU' || filters.currency === 'USD')
      ? `${filters.currency} ${new Intl.NumberFormat(lang).format(amount)}`
      : ''
  return [title, price, feedLabel].filter(Boolean)
}

/**
 * One event per change of state: the same sale read again keeps its `stateSince`, so it is the
 * same event; a relisted advert that sells again gets a new one.
 */
export function listingWatchEventId(item: string, state: ListingWatchState, since: string): string {
  return `${item}~${state}~${since}`
}

const EVENT_ID = /^(\d{6,20})~(sold|reserved)~(\d{4}-\d{2}-\d{2}T[\d:.]+Z)$/

export function parseListingWatchEventId(
  id: string
): { item: string; state: ListingWatchState; since: string } | null {
  const match = EVENT_ID.exec(id)
  return match ? { item: match[1]!, state: match[2] as ListingWatchState, since: match[3]! } : null
}
