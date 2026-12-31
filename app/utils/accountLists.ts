import { EQUIPAR_LISTA_MAX, equiparListaValida, type EquiparListaLine } from './equiparProductos'
import {
  LISTING_SAVED_LIMITS,
  LISTING_SAVED_PREFIX,
  parseListingMarks,
  tidyListingMarks,
} from './listingMarks'
import { propertySaleValidKey } from './propertySales'
import {
  parseRentalFavorite,
  parseRentalSaved,
  RENTAL_SAVED_FAVORITE_LIMIT,
  RENTAL_SAVED_STORAGE_ID,
  serializeRentalSaved,
  type RentalSavedFavorite,
} from './rentalSaved'

/**
 * The adverts a reader saves, in the account as well as in the browser (docs/app/LISTAS_EN_LA_CUENTA.md).
 *
 * Each list keeps its own place in `localStorage` and its own code: this file only knows how to read and
 * write it as entries, and how two copies of a list become one. PURE module: the browser and the server
 * run the same rules.
 */
export interface AccountListEntry {
  key: string
  /** When it was saved or taken out (ms). The newest one wins. */
  at: number
  /** What the list draws. Without it, the advert was taken out. */
  item?: unknown
}
/** What the server last confirmed: when each advert was saved, or taken out (negative). */
export type AccountListAck = Record<string, number>

export interface AccountListKind {
  storage: string
  limit: number
  /** The adverts in the browser; null when what is stored cannot be read. `at` 0 = the list keeps no date. */
  read: (raw: string | null) => Required<AccountListEntry>[] | null
  /** What to store for these adverts; `raw` is what is there now. */
  write: (entries: readonly AccountListEntry[], raw: string | null) => string | null
  /** The advert as this list stores it, or null: the server keeps nothing else. */
  parse: (item: unknown) => { key: string; item: unknown } | null
}

type Read = ReturnType<AccountListKind['read']>
/**
 * Reads a stored list. One that cannot be read is null and never empty: empty means that the reader took
 * everything out, and the account would do the same.
 */
function readStored(
  raw: string | null,
  listOf: (value: any) => unknown,
  parse: (raw: string) => Required<AccountListEntry>[]
): Read {
  if (!raw) return []
  try {
    const list = listOf(JSON.parse(raw))
    const entries = Array.isArray(list) ? parse(raw) : []
    return entries.length || (Array.isArray(list) && !list.length) ? entries : null
  } catch {
    return null
  }
}
const whole = (value: unknown) => value
const itemsOf = (entries: readonly AccountListEntry[]) => entries.map(entry => entry.item)

const RENTALS: AccountListKind = {
  storage: RENTAL_SAVED_STORAGE_ID,
  limit: RENTAL_SAVED_FAVORITE_LIMIT,
  read: raw =>
    readStored(
      raw,
      state => state?.version === 1 && state.favorites,
      text =>
        parseRentalSaved(text).favorites.map(item => ({
          key: item.key,
          at: Date.parse(item.savedAt),
          item,
        }))
    ),
  // The searches saved next to the favourites stay as they are.
  write: (entries, raw) =>
    serializeRentalSaved({
      ...parseRentalSaved(raw),
      favorites: itemsOf(entries) as RentalSavedFavorite[],
    }),
  parse: raw => {
    const item = parseRentalFavorite(raw)
    return item && { key: item.key, item }
  },
}
const SALES: AccountListKind = {
  storage: 'cu_property_sale_favorites',
  limit: 48,
  read: raw =>
    readStored(raw, whole, text =>
      (JSON.parse(text) as unknown[])
        .filter(propertySaleValidKey)
        .map(key => ({ key, at: 0, item: key }))
    ),
  write: entries => JSON.stringify(itemsOf(entries)),
  parse: raw => (propertySaleValidKey(raw) ? { key: raw, item: raw } : null),
}
const HOME: AccountListKind = {
  storage: 'cu_equipar_lista',
  limit: EQUIPAR_LISTA_MAX,
  read: raw =>
    readStored(raw, whole, text =>
      (JSON.parse(text) as unknown[])
        .filter(equiparListaValida)
        .map(item => ({ key: item.listingId, at: 0, item }))
    ),
  write: entries => JSON.stringify(itemsOf(entries)),
  parse: raw => {
    if (!equiparListaValida(raw)) return null
    const item = homeLine(raw)
    return item && { key: item.listingId, item }
  },
}

const short = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : ''
function webUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return null
  try {
    const { href } = new URL(value)
    return href.length <= 2000 ? href : null
  } catch {
    return null
  }
}

/** The line of «Mi lista» with only its own fields, each with a limit. */
function homeLine(line: EquiparListaLine): EquiparListaLine | null {
  const url = webUrl(line.url)
  if (!url || line.listingId.length > 200) return null
  return {
    listingId: line.listingId,
    category: short(line.category, 60),
    categoryLabel: short(line.categoryLabel, 80),
    variantLabel: short(line.variantLabel, 80),
    tier: line.tier,
    rank: line.rank,
    title: short(line.title, 240),
    priceUyu: line.priceUyu,
    price: Number.isFinite(line.price) ? line.price : line.priceUyu,
    currency: line.currency === 'USD' ? 'USD' : 'UYU',
    condition: line.condition === 'used' ? 'used' : 'new',
    sellerName: short(line.sellerName, 120),
    source: short(line.source, 40) as EquiparListaLine['source'],
    url,
    image: webUrl(line.image),
    addedAt: short(line.addedAt, 10),
  }
}

/** The adverts saved from the quick view of a directory (utils/listingMarks.ts): one list each. */
const marksOf = (feed: string): AccountListKind => ({
  storage: LISTING_SAVED_PREFIX + feed,
  limit: LISTING_SAVED_LIMITS.limit,
  read: raw =>
    readStored(raw, whole, text =>
      parseListingMarks(text, Date.now(), LISTING_SAVED_LIMITS).map(item => ({
        key: item.key,
        at: item.at,
        item,
      }))
    ),
  write: entries => (entries.length ? JSON.stringify(itemsOf(entries)) : null),
  parse: raw => {
    const [item] = tidyListingMarks([raw], Date.now(), LISTING_SAVED_LIMITS)
    return item ? { key: item.key, item } : null
  },
})

const OWN: Readonly<Record<string, AccountListKind>> = {
  alquileres: RENTALS,
  ventas: SALES,
  'mi-lista-hogar': HOME,
}
/** More than the lists of the site: about 50 on 2026-12-31. */
export const MAX_ACCOUNT_LISTS = 100

export const accountListKind = (list: string): AccountListKind | null =>
  Object.hasOwn(OWN, list)
    ? OWN[list]!
    : /^[a-z\d][a-z\d-]{1,39}$/.test(list)
      ? marksOf(list)
      : null

/** The list kept under this key of `localStorage`, or null. */
export function accountListOfStorage(storage: string): string | null {
  const own = Object.keys(OWN).find(list => OWN[list]!.storage === storage)
  if (own) return own
  const feed = storage.startsWith(LISTING_SAVED_PREFIX)
    ? storage.slice(LISTING_SAVED_PREFIX.length)
    : ''
  return feed && !Object.hasOwn(OWN, feed) && accountListKind(feed) ? feed : null
}

export const accountListAck = (entries: readonly AccountListEntry[]): AccountListAck =>
  Object.fromEntries(entries.map(({ key, at, item }) => [key, item === undefined ? -at : at]))

/**
 * The browser's list as entries: what is there, and what was there when the server last confirmed it and
 * is gone now. `synced`: this browser already shared this list with the account. `stored`: whether the
 * advert is in the browser although it cannot be read.
 */
export function localEntries(
  items: readonly Required<AccountListEntry>[],
  ack: AccountListAck,
  synced: boolean,
  now: number,
  stored: (key: string) => boolean = () => false
): AccountListEntry[] {
  const live = items.map(({ key, at, item }) => {
    const known = ack[key]
    // A list without dates that was never shared loses to anything the account says of the advert.
    const saved = at || (synced ? now : 1)
    if (known === undefined) return { key, at: saved, item }
    return { key, at: known > 0 ? known : Math.max(saved, 1 - known), item }
  })
  // At least one more than what the account has: a device with its clock behind can also take one out.
  const here = new Set(live.map(({ key }) => key))
  const gone = Object.entries(ack)
    .filter(([key]) => !here.has(key) && !stored(key))
    .map(([key, at]) => ({ key, at: at > 0 ? Math.max(now, at + 1) : -at }))
  return [...live, ...gone]
}

const byNewest = (a: AccountListEntry, b: AccountListEntry) => b.at - a.at

/** One list out of the browser's and the account's: what to draw, and what the account does not know. */
export function reconcile(
  local: readonly AccountListEntry[],
  remote: readonly AccountListEntry[],
  ack: AccountListAck,
  limit: number
): { live: AccountListEntry[]; push: AccountListEntry[] } {
  const theirs = new Map(remote.map(entry => [entry.key, entry]))
  const push = local.filter(entry => {
    const other = theirs.get(entry.key)
    if (other) return entry.at > other.at
    // The account had it and dropped it (its limit, or an old removal): it is not new.
    return ack[entry.key] === undefined
      ? entry.item !== undefined
      : ack[entry.key] !== signed(entry)
  })
  const pushed = new Set(push.map(({ key }) => key))
  const mine = new Map(local.map(entry => [entry.key, entry]))
  const live = [
    ...push,
    // The browser's own copy of the advert stays: it can carry a newer price.
    ...remote
      .filter(({ key }) => !pushed.has(key))
      .map(entry =>
        entry.item === undefined
          ? entry
          : { ...entry, item: mine.get(entry.key)?.item ?? entry.item }
      ),
  ]
    .filter(entry => entry.item !== undefined)
    .sort(byNewest)
    .slice(0, limit)
  return { live, push }
}
const signed = ({ at, item }: AccountListEntry) => (item === undefined ? -at : at)

/** How long a removal is remembered, for a device that comes back late. */
const GONE_MS = 180 * 24 * 60 * 60 * 1000
const MAX_GONE = 200

/** What the account keeps after a device sends its changes. */
export function mergeAccountList(
  stored: readonly AccountListEntry[],
  sent: readonly AccountListEntry[],
  limit: number,
  now: number
): AccountListEntry[] {
  const all = new Map(stored.map(entry => [entry.key, entry]))
  for (const entry of sent) {
    // A device with its clock ahead must not win for ever.
    const at = Math.min(entry.at, now)
    if (at > (all.get(entry.key)?.at ?? 0)) all.set(entry.key, { ...entry, at })
  }
  const sorted = [...all.values()].sort(byNewest)
  return [
    ...sorted.filter(({ item }) => item !== undefined).slice(0, limit),
    ...sorted.filter(({ item, at }) => item === undefined && now - at < GONE_MS).slice(0, MAX_GONE),
  ]
}

/** What a device sends, checked: one entry for each advert, and only what the list knows how to draw. */
export function accountListSent(kind: AccountListKind, raw: unknown): AccountListEntry[] {
  if (!Array.isArray(raw)) return []
  const entries = new Map<string, AccountListEntry>()
  for (const value of raw.slice(0, kind.limit + MAX_GONE)) {
    if (!value || typeof value !== 'object') continue
    const { key, at, item } = value as Record<string, unknown>
    if (typeof key !== 'string' || !key || key.length > 200) continue
    if (typeof at !== 'number' || !Number.isFinite(at) || at <= 0) continue
    if (item === undefined || item === null) entries.set(key, { key, at })
    else {
      const parsed = kind.parse(item)
      if (parsed?.key === key) entries.set(key, { key, at, item: parsed.item })
    }
  }
  return [...entries.values()]
}
