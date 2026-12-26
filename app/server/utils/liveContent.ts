// The editorial content the site is serving: the one compiled in this build, or a newer one that
// `scripts/publish-content.mjs` left in `.data/contenido/catalogo.json` when a change touched only
// texts. docs/app/CONTENIDO_SIN_BUILD.md.
//
// A file and not a database: the guides are read on every page view and the database may be down.
// `.data` is outside git and outside `.output`, so it survives a deploy.
//
// Three rules keep it from ever being worse than the compiled catalogue:
//   - No file, the normal state, is the compiled one.
//   - The file says over which build it was published (`base`). A newer build already carries that
//     text, or a later one, so it ignores the file.
//   - A file that cannot be read keeps what was being served, with one warning.
import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { MIN_GUIDES, compiledCatalog, type ContentCatalog } from '../../utils/contentCatalog'
import type { Guide } from '../../utils/guides'
import type { JsonPage } from '../../utils/jsonPage'
import { contentHash } from './contentHash'

export const CONTENT_REFRESH_MS = 5_000
export const LIVE_CONTENT_FILE = '.data/contenido/catalogo.json'

/** What the script writes. */
export interface PublishedContent {
  /** `contentHash` of the catalogue compiled in the build it was published over. */
  readonly base: string
  readonly catalog: ContentCatalog
}

export interface LiveContent {
  /** What to serve now. The same object while nothing changes: safe as the key of a memo. */
  catalog(): ContentCatalog
  version(): { hash: string; compiled: string }
}

export interface LiveContentOptions {
  compiled?: ContentCatalog
  path?: () => string
  now?: () => number
  stamp?: (path: string) => string
  read?: (path: string) => string
  warn?: (message: string, detail?: unknown) => void
}

/** The size and the time of the file: it is read again only when one of them moves. */
const fileStamp = (path: string): string => {
  const { mtimeMs, size } = statSync(path)
  return `${mtimeMs}-${size}`
}

const isMissing = (error: unknown): boolean =>
  (error as { code?: string } | null)?.code === 'ENOENT'

function parse(text: string): PublishedContent {
  const file = JSON.parse(text) as Partial<PublishedContent> | null
  const catalog = file?.catalog
  if (
    typeof file?.base !== 'string' ||
    !Array.isArray(catalog?.guides) ||
    catalog.guides.length < MIN_GUIDES ||
    !Array.isArray(catalog.pages) ||
    !catalog.themes
  )
    throw new Error('it is not a content catalogue')
  return { base: file.base, catalog }
}

export function createLiveContent(options: LiveContentOptions = {}): LiveContent {
  const {
    compiled = compiledCatalog,
    path = () => resolve(process.cwd(), LIVE_CONTENT_FILE),
    now = Date.now,
    stamp = fileStamp,
    read = file => readFileSync(file, 'utf8'),
    warn = (message, detail) => console.warn(message, detail ?? ''),
  } = options

  const base = contentHash(compiled)
  let served = compiled
  let servedHash = base
  let seen = ''
  let checkedAt = Number.NEGATIVE_INFINITY

  const refresh = () => {
    if (now() - checkedAt < CONTENT_REFRESH_MS) return
    checkedAt = now()
    let current = ''
    try {
      current = stamp(path())
      if (current === seen) return
      const file = parse(read(path()))
      served = file.base === base ? file.catalog : compiled
      servedHash = served === compiled ? base : contentHash(served)
    } catch (error) {
      if (isMissing(error)) {
        served = compiled
        servedHash = base
      } else {
        warn('[content] the published catalogue cannot be read; still serving the last one', error)
      }
    }
    seen = current
  }

  return {
    catalog() {
      refresh()
      return served
    },
    version() {
      refresh()
      return { hash: servedHash, compiled: base }
    },
  }
}

const live = createLiveContent()

export const contentCatalog = (): ContentCatalog => live.catalog()
export const contentVersion = () => live.version()

/** A value computed from the catalogue, kept while the catalogue is the same one. */
export function fromContent<T>(compute: (catalog: ContentCatalog) => T): () => T {
  let of: ContentCatalog | undefined
  let value: T
  return () => {
    const catalog = contentCatalog()
    if (catalog !== of) {
      value = compute(catalog)
      of = catalog
    }
    return value
  }
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/** `undefined`: there is no such guide. `null`: it is the one this build carries. */
export function changedGuide(
  slug: string,
  catalog = contentCatalog(),
  compiled = compiledCatalog
): { guide: Guide; theme: string } | null | undefined {
  const guide = catalog.guides.find(item => item.slug === slug)
  if (!guide) return undefined
  if (catalog === compiled) return null
  const theme = catalog.themes[slug] ?? ''
  const old = compiled.guides.find(item => item.slug === slug)
  return same(guide, old) && theme === (compiled.themes[slug] ?? '') ? null : { guide, theme }
}

/** What a list of guides needs, without the text of each one. */
export interface GuideList {
  readonly guides: ReadonlyArray<Pick<Guide, 'slug' | 'title' | 'description' | 'tag'>>
  readonly themes: ContentCatalog['themes']
}

const guideList = ({ guides, themes }: ContentCatalog): GuideList => ({
  guides: guides.map(({ slug, title, description, tag }) => ({ slug, title, description, tag })),
  themes,
})

/** `null`: the list is the one this build carries, even if the text of a guide is not. */
export function guideListChange(catalog: ContentCatalog, compiled: ContentCatalog) {
  if (catalog === compiled) return null
  const list = guideList(catalog)
  return same(list, guideList(compiled)) ? null : list
}
export const changedGuideList = fromContent(catalog => guideListChange(catalog, compiledCatalog))

export function changedPage(
  path: string,
  catalog = contentCatalog(),
  compiled = compiledCatalog
): JsonPage | null | undefined {
  const page = catalog.pages.find(item => item.path === path)
  if (!page) return undefined
  if (catalog === compiled) return null
  return same(
    page,
    compiled.pages.find(item => item.path === path)
  )
    ? null
    : page
}
