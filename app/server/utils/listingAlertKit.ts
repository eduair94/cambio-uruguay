/** What every listing directory of the alert engine is made of (`listingAlertSources.ts`). */
import type { RentalAlertCandidate, RentalAlertMoney } from '../../utils/rentalAlerts'

export type Row = Record<string, any>
export const PAGE = 1000

/**
 * A filterable fact that an advert may get later than its first appearance: its own page is read
 * hours after the search card, or the job finds out that it is an opportunity. `known` says when the
 * value is one a filter can select; without it, any value that is not empty.
 */
export interface ListingAlertMark {
  path: string
  known?: (value: unknown, row: Row) => boolean
}

export interface ListingAlertSource {
  prefix: string
  meta: () => Promise<Row | null>
  scan: (after: string, now: number) => Promise<Row[]>
  price: (row: Row) => RentalAlertMoney | null
  validKey: (key: string) => boolean
  match: (filters: Record<string, string>, keys: string[], now: number) => Promise<Row[]>
  build: (row: Row) => RentalAlertCandidate | null
  marks?: readonly ListingAlertMark[]
  /** The directory's own Mongo filter (or its field paths): which facts this search looks at. */
  criteria?: (filters: Record<string, string>) => Record<string, unknown>
  /** The publisher writes the meta first and the rows after it, for at most this long. */
  settleMs?: number
}

const number = new Intl.NumberFormat('es-UY')
export const text = (value: unknown, max = 200) =>
  typeof value === 'string' ? value.trim().slice(0, max) : ''

export function money(amount: unknown, currency: unknown): RentalAlertMoney | null {
  return typeof amount === 'number' &&
    Number.isFinite(amount) &&
    amount > 0 &&
    (currency === 'UYU' || currency === 'USD')
    ? { amount, currency }
    : null
}

/** A deduced currency (Facebook) never counts for opportunities and never makes a drop either. */
export const statedPrice = (row: Row): RentalAlertMoney | null =>
  row.currencyInferred === true ? null : money(row.price, row.currency)

export const count = (value: unknown, unit: string) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0
    ? `${number.format(value)} ${unit}`
    : null

export function candidate(
  id: string,
  row: Row,
  price: RentalAlertMoney,
  url: string,
  facts: Array<string | false | null | undefined>,
  extra: Partial<RentalAlertCandidate> = {}
): RentalAlertCandidate {
  return {
    id,
    propertyKey: id,
    title: text(row.title, 300) || id,
    url,
    price,
    expenses: null,
    department: text(row.department, 100),
    neighborhood: '',
    bedrooms: null,
    image: null,
    facts: facts.filter((fact): fact is string => typeof fact === 'string' && fact !== ''),
    ...extra,
  }
}

/** The projection of a scan: the key, the price and every fact with a mark, each path once. */
export function scanFields(
  key: string,
  marks: readonly ListingAlertMark[] = [],
  price: readonly string[] = ['price', 'currency', 'currencyInferred']
): Record<string, 0 | 1> {
  const paths = marks.map(mark => mark.path)
  // Mongo refuses a field together with one of its own (`opportunity` and `opportunity.tier`).
  const own = paths.filter(path => !paths.some(other => path.startsWith(`${other}.`)))
  return { _id: 0, ...Object.fromEntries([key, ...price, ...own].map(path => [path, 1 as const])) }
}

const valueAt = (row: Row, path: string): unknown =>
  path.split('.').reduce<unknown>((value, part) => (value as Row | null | undefined)?.[part], row)

export const present = (value: unknown) =>
  value !== null &&
  value !== undefined &&
  value !== false &&
  value !== '' &&
  !(Array.isArray(value) && !value.length)

export const knownMarks = (row: Row, marks: readonly ListingAlertMark[] = []): string[] =>
  marks
    .filter(({ path, known = present }) => known(valueAt(row, path), row))
    .map(({ path }) => path)

/** Every field a Mongo filter looks at, `$and`/`$or` included. */
export function criteriaPaths(criteria: unknown): string[] {
  if (Array.isArray(criteria)) return criteria.flatMap(criteriaPaths)
  if (!criteria || typeof criteria !== 'object') return []
  return Object.entries(criteria).flatMap(([key, value]) =>
    key.startsWith('$') ? criteriaPaths(value) : [key]
  )
}
