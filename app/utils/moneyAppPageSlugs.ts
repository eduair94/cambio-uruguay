// The app pages of /apps-economia-uruguay/<slug>: which apps have one, their address and the name
// people type for them.
//
// IMPORT-FREE on purpose, like `entityPageSlugs.ts`: the directory links each card, the sitemap lists
// every URL and the route guard resolves a slug, and none of them needs the catalogue of apps for it.
// `tests/unit/moneyAppPages.test.ts` pins each id against `usefulAppsCatalog.ts` and `moneyApps.ts`.
//
// What each page answers and what it leaves to the others: docs/app/PAGINAS_DE_APPS.md.

export const MONEY_APPS_PATH = '/apps-economia-uruguay'

export interface MoneyAppPageRef {
  /** Id in `usefulAppsCatalog.ts`: the store listing, what it does and what it asks for. */
  readonly id: string
  /** Once published it is a URL: never rename one. */
  readonly slug: string
  /** As people say it, not as the store lists it. */
  readonly name: string
  /** Id in `moneyApps.ts`, the directory's own catalogue. */
  readonly directoryId?: string
  /** Id in `debitCards.ts`, when the app comes with a card we rank. */
  readonly cardId?: string
  /** Id in REDDIT_ENTITIES, when there are enough opinions about the issuer to show them. */
  readonly redditId?: string
  readonly group: 'banco' | 'cuenta' | 'credito' | 'pagos'
}

export const MONEY_APP_PAGES: readonly MoneyAppPageRef[] = Object.freeze([
  {
    id: 'prex',
    slug: 'prex',
    name: 'Prex',
    directoryId: 'prex',
    cardId: 'prex',
    redditId: 'prex',
    group: 'cuenta',
  },
  {
    id: 'midinero',
    slug: 'midinero',
    name: 'MiDinero',
    directoryId: 'midinero',
    cardId: 'midinero',
    redditId: 'midinero',
    group: 'cuenta',
  },
  {
    id: 'mercado-pago',
    slug: 'mercado-pago',
    name: 'Mercado Pago',
    directoryId: 'mercado-pago',
    cardId: 'mercado-pago',
    redditId: 'mercadopago',
    group: 'cuenta',
  },
  {
    id: 'oca',
    slug: 'oca',
    name: 'OCA',
    directoryId: 'oca-app',
    cardId: 'oca-blue',
    redditId: 'oca',
    group: 'cuenta',
  },
  {
    id: 'ebrou',
    slug: 'brou',
    name: 'BROU',
    directoryId: 'brou-ebrou',
    cardId: 'brou-debito',
    redditId: 'brou',
    group: 'banco',
  },
  {
    id: 'itau',
    slug: 'itau',
    name: 'Itaú',
    directoryId: 'itau-uruguay',
    cardId: 'itau-debito',
    redditId: 'itau',
    group: 'banco',
  },
  {
    id: 'santander',
    slug: 'santander',
    name: 'Santander',
    directoryId: 'santander-uruguay',
    cardId: 'santander-debito',
    redditId: 'santander',
    group: 'banco',
  },
  {
    id: 'bbva',
    slug: 'bbva',
    name: 'BBVA',
    directoryId: 'bbva-uruguay',
    cardId: 'bbva-debito',
    redditId: 'bbva',
    group: 'banco',
  },
  {
    id: 'scotiabank',
    slug: 'scotiabank',
    name: 'Scotiabank',
    directoryId: 'scotiabank-uruguay-scotia-movil',
    cardId: 'scotiabank-debito',
    redditId: 'scotiabank',
    group: 'banco',
  },
  { id: 'heritage', slug: 'heritage', name: 'Heritage', group: 'banco' },
  { id: 'creditel', slug: 'creditel', name: 'Creditel', redditId: 'creditel', group: 'credito' },
  { id: 'cabal', slug: 'cabal', name: 'Cabal', group: 'credito' },
  { id: 'passcard', slug: 'passcard', name: 'Passcard', redditId: 'passcard', group: 'credito' },
  { id: 'verde-fucac', slug: 'verde', name: 'Verde (ex FUCAC)', group: 'credito' },
  { id: 'abitab', slug: 'abitab', name: 'Abitab', directoryId: 'abitab', group: 'pagos' },
  {
    id: 'miredpagos',
    slug: 'miredpagos',
    name: 'Miredpagos',
    directoryId: 'miredpagos',
    group: 'pagos',
  },
  { id: 'paganza', slug: 'paganza', name: 'Paganza', directoryId: 'paganza', group: 'pagos' },
  { id: 'tuapp', slug: 'tuapp', name: 'tuapp', directoryId: 'tuapp-antel', group: 'pagos' },
])

export function moneyAppPagePath(slug: string): string {
  return `${MONEY_APPS_PATH}/${slug}`
}

export function moneyAppPageBySlug(slug: string): MoneyAppPageRef | undefined {
  return MONEY_APP_PAGES.find(page => page.slug === slug)
}

/** The page of a card of the directory, or `undefined` when that app has none. */
export function moneyAppPageForDirectory(directoryId: string): string | undefined {
  const page = MONEY_APP_PAGES.find(entry => entry.directoryId === directoryId)
  return page && moneyAppPagePath(page.slug)
}
