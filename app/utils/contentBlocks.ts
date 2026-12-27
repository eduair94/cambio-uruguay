// The pieces a text stored as DATA is written with: a paragraph, a list, a table, a note, a rule of the
// law. An article of /actualidad (`utils/actualidad.ts`), a guide (`utils/guides.ts`) and a page of
// `contenido/paginas` share them, and `components/ContentBlock.vue` draws each one with the site's
// own component. What is stored never carries markup: **bold** and [links](/path), `utils/richText.ts`.
//
// PURE module: no Vue or Nuxt, relative imports only.

import { isSafeHref, richTextLinks } from './richText'

/** One line of the calculator: a price that changes, or a rise over an amount the reader types. */
export type CostRow =
  | {
      readonly id: string
      readonly label: string
      /** Pesos per month, before and after. */
      readonly before: number
      readonly after: number
    }
  | {
      readonly id: string
      readonly label: string
      /** Percentage over what the reader pays today. */
      readonly pct: number
      /** A round amount to start from, shown as an example. */
      readonly example: number
    }

export interface BlockTableHeader {
  readonly title: string
  readonly align?: 'start' | 'end'
  readonly prose?: boolean
}

export type ContentBlock =
  | { readonly type: 'text'; readonly text: string }
  | { readonly type: 'list'; readonly items: readonly string[] }
  | {
      readonly type: 'steps'
      readonly steps: readonly { title?: string; text: string }[]
      /** `false`: the title of a step is bold text and not a heading of the page. */
      readonly headings?: boolean
    }
  | {
      readonly type: 'table'
      /** What the table is, for a screen reader. */
      readonly caption?: string
      readonly headers: readonly BlockTableHeader[]
      readonly rows: readonly (readonly string[])[]
    }
  | {
      readonly type: 'note'
      readonly tone: BlockTone
      /** An mdi icon instead of the tone's own. */
      readonly icon?: string
      readonly label?: string
      readonly title?: string
      readonly text: string
    }
  | { readonly type: 'stats'; readonly stats: readonly BlockStat[] }
  /** Options the reader picks from, each with its photo (`PhotoTiles`). */
  | { readonly type: 'cards'; readonly cards: readonly BlockCard[] }
  | { readonly type: 'calculator'; readonly rows: readonly CostRow[] }
  /** A rule: what it means, its literal sentence and its article (`NormCard`). */
  | {
      readonly type: 'norm'
      readonly headline: string
      readonly detail?: string
      readonly quote: string
      readonly article: string
      readonly url: string
    }
  /** A component of the site, by its name in {@link BLOCK_COMPONENTS}: it brings its own data. */
  | { readonly type: 'component'; readonly name: BlockComponent }

/**
 * Icons that only a text of `contenido/` uses. The icon font is cut at build time, so naming one here
 * is what makes the change that brings it a build (`tests/unit/contentCatalog.test.ts`).
 */
export const CONTENT_ICONS = ['mdi-phone-off-outline'] as const

/**
 * The components a text may place between its paragraphs. A closed list: what is stored is a name,
 * never markup, and `components/ContentBlock.vue` says what each one draws. Adding one is code.
 */
export const BLOCK_COMPONENTS = ['shelter-lines'] as const
export type BlockComponent = (typeof BLOCK_COMPONENTS)[number]

export const BLOCK_TONES = ['primary', 'info', 'warning', 'success', 'error'] as const
export type BlockTone = (typeof BLOCK_TONES)[number]
export interface BlockStat {
  readonly label: string
  readonly value: string
  readonly note?: string
}

export interface BlockCard {
  readonly title: string
  /** A path of this site: the whole card is the link. */
  readonly to?: string
  /** Only in a page of data: the advert the card shows, in its shop. Instead of `to`. */
  readonly url?: string
  /** One of the site's own pictures ({@link isOwnImage}). Without it, the card shows an icon. */
  readonly image?: string
  /** What the picture shows, when the title does not say it. */
  readonly alt?: string
  /** The figure of the card: «$ 502». */
  readonly value?: string
  readonly note?: string
}

/** Where the site keeps the photos it copies (classes/media/b2.ts). */
const PHOTO_HOST = 'https://fotos.cambio-uruguay.com'

/**
 * A picture that is the site's to show and will still be there: a file of `public/img` or of its
 * photo bucket, but not the copy of a Facebook advert, deleted days after the advert goes.
 */
export function isOwnImage(src: string): boolean {
  const copied = src.startsWith(`${PHOTO_HOST}/`)
  const path = copied ? src.slice(PHOTO_HOST.length) : src
  return (
    (copied || path.startsWith('/img/')) &&
    !path.includes('..') &&
    !/^\/fbg?\//.test(path) &&
    /^\/[\w./-]+\.(?:webp|avif|jpe?g|png|svg)$/.test(path)
  )
}

/** An advert or its photo, on the shop's own site: never Facebook, whose addresses die within days. */
function isAdvertUrl(src: string): boolean {
  return (
    /^https:\/\/\S+$/.test(src) &&
    !SOCIAL_HOSTS.test(sourceHost(src)) &&
    !/(?:^|\.)fbcdn\.net$/.test(sourceHost(src))
  )
}

/** A post is a lead, never the source of a fact: the original document or outlet is. */
export const SOCIAL_HOSTS =
  /(?:^|\.)(?:linkedin|facebook|instagram|threads|twitter|x|tiktok|reddit|youtube|wa|t)\.(?:com|net|me)$|(?:^|\.)youtu\.be$/

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

export function sourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase()
  } catch {
    return ''
  }
}

/** Reads an unknown body field by field: what is not in the schema is dropped, never stored. */
export class BlockReader {
  readonly issues: string[] = []

  fail(at: string, message: string): void {
    this.issues.push(`${at}: ${message}`)
  }

  object(value: unknown, at: string): Record<string, unknown> {
    if (value && typeof value === 'object' && !Array.isArray(value))
      return value as Record<string, unknown>
    this.fail(at, 'tiene que ser un objeto')
    return {}
  }

  text(value: unknown, at: string, max: number): string {
    const text = typeof value === 'string' ? value.trim() : ''
    if (!text) this.fail(at, 'falta el texto')
    else if (text.length > max) this.fail(at, `mide ${text.length} (máximo ${max})`)
    if (/<[a-z/!]/i.test(text)) this.fail(at, 'trae HTML: sólo **negrita** y [texto](enlace)')
    return text
  }

  optional(value: unknown, at: string, max: number): string | undefined {
    return value === undefined || value === null || value === ''
      ? undefined
      : this.text(value, at, max)
  }

  rich(value: unknown, at: string, max: number): string {
    const text = this.text(value, at, max)
    for (const href of richTextLinks(text))
      if (!isSafeHref(href)) this.fail(at, `el enlace ${href} no es una ruta interna ni https`)
      else if (SOCIAL_HOSTS.test(sourceHost(href)))
        this.fail(at, `enlaza una red social (${href}): enlazá la fuente original`)
    return text
  }

  list<T>(
    value: unknown,
    at: string,
    min: number,
    max: number,
    read: (item: unknown, at: string) => T
  ): T[] {
    const items = Array.isArray(value) ? value : []
    if (items.length < min || items.length > max)
      this.fail(at, `trae ${items.length} (de ${min} a ${max})`)
    return items.slice(0, max).map((item, index) => read(item, `${at}[${index}]`))
  }

  oneOf<T extends string>(value: unknown, at: string, options: readonly T[]): T {
    if (!options.includes(value as T)) this.fail(at, `«${value}» no es ${options.join(', ')}`)
    return value as T
  }

  amount(value: unknown, at: string): number {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > 10_000_000)
      this.fail(at, 'tiene que ser un número mayor que cero')
    return Number(value)
  }

  id(value: unknown, at: string): string {
    const id = typeof value === 'string' ? value : ''
    if (!ID.test(id) || id.length > 80) this.fail(at, `«${id}» va en minúsculas y con guiones`)
    return id
  }

  icon(value: unknown, at: string): string | undefined {
    if (value === undefined) return undefined
    if (typeof value !== 'string' || !/^mdi-[a-z0-9-]+$/.test(value))
      this.fail(at, `«${value}» no es un ícono mdi`)
    return value as string
  }

  day(value: unknown, at: string): string {
    const day = typeof value === 'string' ? value : ''
    if (!ISO_DAY.test(day) || Number.isNaN(Date.parse(day)))
      this.fail(at, `«${day}» no es un día AAAA-MM-DD`)
    return day
  }
}

/** `{ a, b: undefined }` → `{ a }`: an absent field stays absent in the stored document. */
export function compactFields<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T
}

export function readStat(r: BlockReader, raw: unknown, at: string): BlockStat {
  const stat = r.object(raw, at)
  return compactFields({
    label: r.text(stat.label, `${at}.label`, 60),
    value: r.text(stat.value, `${at}.value`, 30),
    note: r.optional(stat.note, `${at}.note`, 90),
  })
}

function readCard(r: BlockReader, raw: unknown, at: string, source: BlockSource): BlockCard {
  const card = r.object(raw, at)
  const to = r.optional(card.to, `${at}.to`, 160)
  if (to && !(to.startsWith('/') && isSafeHref(to)))
    r.fail(`${at}.to`, `«${to}» no es una ruta interna`)
  const data = source === 'data'
  const url = data ? r.optional(card.url, `${at}.url`, 600) : undefined
  if (url && !isAdvertUrl(url)) r.fail(`${at}.url`, `«${url}» no es la página de un aviso`)
  if (url && to) r.fail(at, 'trae dos enlaces: `to` y `url`')
  const image = r.optional(card.image, `${at}.image`, data ? 600 : 300)
  if (image && !isOwnImage(image) && !(data && isAdvertUrl(image)))
    r.fail(`${at}.image`, `«${image}» no es una imagen del sitio (/img/… o ${PHOTO_HOST}/…)`)
  return compactFields({
    title: r.text(card.title, `${at}.title`, 60),
    to,
    url,
    image,
    alt: r.optional(card.alt, `${at}.alt`, 140),
    value: r.optional(card.value, `${at}.value`, 30),
    note: r.optional(card.note, `${at}.note`, 90),
  })
}

function readCostRow(r: BlockReader, raw: unknown, at: string): CostRow {
  const row = r.object(raw, at)
  const base = { id: r.id(row.id, `${at}.id`), label: r.text(row.label, `${at}.label`, 80) }
  if (row.pct !== undefined) {
    const pct = r.amount(row.pct, `${at}.pct`)
    if (pct > 200) r.fail(`${at}.pct`, `${pct} % no parece un aumento`)
    return { ...base, pct, example: r.amount(row.example, `${at}.example`) }
  }
  return {
    ...base,
    before: r.amount(row.before, `${at}.before`),
    after: r.amount(row.after, `${at}.after`),
  }
}

function readTable(
  r: BlockReader,
  block: Record<string, unknown>,
  at: string,
  source: BlockSource
): ContentBlock {
  const caption =
    source === 'repo'
      ? r.optional(block.caption, `${at}.caption`, 160)
      : r.text(block.caption, `${at}.caption`, 160)
  const headers = r.list(block.headers, `${at}.headers`, 2, 5, (raw, where) => {
    const header = r.object(raw, where)
    return compactFields({
      title: r.text(header.title, `${where}.title`, 40),
      align: header.align === 'end' ? ('end' as const) : undefined,
      prose: header.prose === true ? true : undefined,
    })
  })
  const rows = r.list(block.rows, `${at}.rows`, 1, 40, (raw, where) => {
    const cells = r.list(raw, where, 2, 5, (cell, cellAt) =>
      r.rich(cell, cellAt, source === 'data' ? 800 : 300)
    )
    if (cells.length !== headers.length)
      r.fail(where, `tiene ${cells.length} celdas y la tabla ${headers.length} columnas`)
    return cells
  })
  return compactFields({ type: 'table' as const, caption, headers, rows })
}

/** The rows of a `<FactTable>`, objects by column, as a block: for a page that computes them. */
export function tableBlock<K extends string>(
  headers: readonly (BlockTableHeader & { readonly key: K })[],
  items: readonly Readonly<Record<K, string>>[]
): ContentBlock {
  return {
    type: 'table',
    headers: headers.map(({ key: _key, ...header }) => header),
    rows: items.map(item => headers.map(header => item[header.key])),
  }
}

/**
 * Where the text comes from. `repo`: a file of `contenido/`, read by a person in a pull request, may
 * place a component of the site and leave a table without a caption. `api`: an article published
 * through `POST /api/actualidad/publish`. `data`: a page a job writes from adverts (docs/app/
 * PAGINAS_DE_DATOS.md): its cards show the photo of the advert and open it, and a cell may carry the
 * long address of one.
 */
export type BlockSource = 'repo' | 'api' | 'data'

export function readBlock(
  r: BlockReader,
  raw: unknown,
  at: string,
  source: BlockSource = 'api'
): ContentBlock {
  const block = r.object(raw, at)
  switch (block.type) {
    case 'text':
      return { type: 'text', text: r.rich(block.text, `${at}.text`, 1200) }
    case 'list':
      return {
        type: 'list',
        items: r.list(block.items, `${at}.items`, 2, 14, (item, where) => r.rich(item, where, 500)),
      }
    case 'steps':
      return compactFields({
        type: 'steps' as const,
        headings: block.headings === false ? false : undefined,
        steps: r.list(block.steps, `${at}.steps`, 2, 10, (item, where) => {
          const step = r.object(item, where)
          return compactFields({
            title: r.optional(step.title, `${where}.title`, 90),
            text: r.rich(step.text, `${where}.text`, 600),
          })
        }),
      })
    case 'table':
      return readTable(r, block, at, source)
    case 'note':
      return compactFields({
        type: 'note' as const,
        tone: r.oneOf(block.tone, `${at}.tone`, BLOCK_TONES),
        icon: r.icon(block.icon, `${at}.icon`),
        label: r.optional(block.label, `${at}.label`, 60),
        title: r.optional(block.title, `${at}.title`, 140),
        text: r.rich(block.text, `${at}.text`, 800),
      })
    case 'stats':
      return {
        type: 'stats',
        stats: r.list(block.stats, `${at}.stats`, 2, 4, (item, where) => readStat(r, item, where)),
      }
    case 'cards':
      return {
        type: 'cards',
        cards: r.list(block.cards, `${at}.cards`, 2, 24, (item, where) =>
          readCard(r, item, where, source)
        ),
      }
    case 'calculator':
      return {
        type: 'calculator',
        rows: r.list(block.rows, `${at}.rows`, 1, 10, (item, where) => readCostRow(r, item, where)),
      }
    case 'norm': {
      const url = r.text(block.url, `${at}.url`, 500)
      if (!/^https?:\/\/\S+$/.test(url)) r.fail(`${at}.url`, 'no es una dirección absoluta')
      return compactFields({
        type: 'norm' as const,
        headline: r.text(block.headline, `${at}.headline`, 140),
        detail: r.optional(block.detail, `${at}.detail`, 600),
        quote: r.text(block.quote, `${at}.quote`, 900),
        article: r.text(block.article, `${at}.article`, 140),
        url,
      })
    }
    case 'component':
      if (source === 'repo')
        return { type: 'component', name: r.oneOf(block.name, `${at}.name`, BLOCK_COMPONENTS) }
  }
  r.fail(`${at}.type`, `«${block.type}» no es un bloque conocido`)
  return { type: 'text', text: '' }
}

/** Every sentence of a list of blocks, with its marks: for a length, a search or its links. */
export function blockTexts(blocks: readonly ContentBlock[]): string[] {
  return blocks.flatMap(block => {
    switch (block.type) {
      case 'text':
      case 'note':
        return [block.text]
      case 'list':
        return [...block.items]
      case 'steps':
        return block.steps.map(step => `${step.title ?? ''} ${step.text}`)
      case 'table':
        return block.rows.flat()
      case 'cards':
        return block.cards.map(
          ({ title, to, note }) => `${to ? `[${title}](${to})` : title} ${note ?? ''}`
        )
      case 'norm':
        return [block.detail ?? '', block.quote]
      default:
        return []
    }
  })
}
