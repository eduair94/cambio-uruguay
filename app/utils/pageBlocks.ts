// The body of a page written as DATA: sections of blocks (text, list, steps, table, note, stats, cards
// with a photo, calculator), checked by `readSections` and drawn by `components/PageBlocks.vue`.
//
// ONE format for the two ways a page is born, so they look the same and the text moves between them:
//   - an article in the database (`/actualidad`), published through the API with no build;
//   - an editorial page of the kit whose brief brings `sections` (`npm run new:page`).
// A new kind of block goes here once and both have it. Guide: docs/app/PAGINAS_DE_CONTENIDO.md.
//
// PURE module: no Vue or Nuxt, relative imports only.

import { isSafeHref, richTextLinks } from './richText'

/** Where the site keeps the photos it copies (classes/media/b2.ts). */
const PHOTO_HOST = 'https://fotos.cambio-uruguay.com'

/** A picture that is the site's to show: a file of `public/img` or of its photo bucket. */
export function isOwnImage(src: string): boolean {
  const path = src.startsWith(`${PHOTO_HOST}/`) ? src.slice(PHOTO_HOST.length) : src
  const own = path !== src || path.startsWith('/img/')
  return own && !path.includes('..') && /^\/[\w./-]+\.(?:webp|avif|jpe?g|png|svg)$/.test(path)
}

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

export interface PageTableHeader {
  readonly title: string
  readonly align?: 'start' | 'end'
  readonly prose?: boolean
}

export type PageBlock =
  | { readonly type: 'text'; readonly text: string }
  | { readonly type: 'list'; readonly items: readonly string[] }
  | { readonly type: 'steps'; readonly steps: readonly { title?: string; text: string }[] }
  | {
      readonly type: 'table'
      readonly caption: string
      readonly headers: readonly PageTableHeader[]
      readonly rows: readonly (readonly string[])[]
    }
  | {
      readonly type: 'note'
      readonly tone: NoteTone
      readonly label?: string
      readonly title?: string
      readonly text: string
    }
  | { readonly type: 'stats'; readonly stats: readonly PageStat[] }
  | { readonly type: 'cards'; readonly cards: readonly PageCard[] }
  | { readonly type: 'calculator'; readonly rows: readonly CostRow[] }

export const NOTE_TONES = ['primary', 'info', 'warning', 'success', 'error'] as const
export type NoteTone = (typeof NOTE_TONES)[number]
export interface PageStat {
  readonly label: string
  readonly value: string
  readonly note?: string
}

/** A thing the reader can pick, with its photo: `components/PhotoTiles.vue` draws them. */
export interface PageCard {
  readonly title: string
  /** A path of this site: the whole card is the link. */
  readonly to?: string
  /** One of the site's own pictures (`isOwnImage`). Without it, the card shows an icon. */
  readonly image?: string
  /** What the picture shows, when the title does not say it. */
  readonly alt?: string
  /** The figure of the card: «$ 502». */
  readonly value?: string
  readonly note?: string
}

export interface PageSectionData {
  /** The anchor: short, in Spanish, never changed. */
  readonly id: string
  readonly title: string
  readonly intro?: string
  readonly blocks: readonly PageBlock[]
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
export class Reader {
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

  day(value: unknown, at: string): string {
    const day = typeof value === 'string' ? value : ''
    if (!ISO_DAY.test(day) || Number.isNaN(Date.parse(day)))
      this.fail(at, `«${day}» no es un día AAAA-MM-DD`)
    return day
  }
}

/** `{ a, b: undefined }` → `{ a }`: an absent field stays absent in the stored document. */
export function compact<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T
}

export function readStat(r: Reader, raw: unknown, at: string): PageStat {
  const stat = r.object(raw, at)
  return compact({
    label: r.text(stat.label, `${at}.label`, 60),
    value: r.text(stat.value, `${at}.value`, 30),
    note: r.optional(stat.note, `${at}.note`, 90),
  })
}

function readCostRow(r: Reader, raw: unknown, at: string): CostRow {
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

function readTable(r: Reader, block: Record<string, unknown>, at: string): PageBlock {
  const headers = r.list(block.headers, `${at}.headers`, 2, 5, (raw, where) => {
    const header = r.object(raw, where)
    return compact({
      title: r.text(header.title, `${where}.title`, 40),
      align: header.align === 'end' ? ('end' as const) : undefined,
      prose: header.prose === true ? true : undefined,
    })
  })
  const rows = r.list(block.rows, `${at}.rows`, 1, 40, (raw, where) => {
    const cells = r.list(raw, where, 2, 5, (cell, cellAt) => r.rich(cell, cellAt, 300))
    if (cells.length !== headers.length)
      r.fail(where, `tiene ${cells.length} celdas y la tabla ${headers.length} columnas`)
    return cells
  })
  return { type: 'table', caption: r.text(block.caption, `${at}.caption`, 160), headers, rows }
}

function readCard(r: Reader, raw: unknown, at: string): PageCard {
  const card = r.object(raw, at)
  const to = r.optional(card.to, `${at}.to`, 160)
  if (to && !(to.startsWith('/') && isSafeHref(to)))
    r.fail(`${at}.to`, `«${to}» no es una ruta interna`)
  const image = r.optional(card.image, `${at}.image`, 300)
  if (image && !isOwnImage(image))
    r.fail(`${at}.image`, `«${image}» no es una imagen del sitio (/img/… o ${PHOTO_HOST}/…)`)
  return compact({
    title: r.text(card.title, `${at}.title`, 60),
    to,
    image,
    alt: r.optional(card.alt, `${at}.alt`, 140),
    value: r.optional(card.value, `${at}.value`, 30),
    note: r.optional(card.note, `${at}.note`, 90),
  })
}

function readBlock(r: Reader, raw: unknown, at: string): PageBlock {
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
      return {
        type: 'steps',
        steps: r.list(block.steps, `${at}.steps`, 2, 10, (item, where) => {
          const step = r.object(item, where)
          return compact({
            title: r.optional(step.title, `${where}.title`, 90),
            text: r.rich(step.text, `${where}.text`, 600),
          })
        }),
      }
    case 'table':
      return readTable(r, block, at)
    case 'note':
      return compact({
        type: 'note' as const,
        tone: r.oneOf(block.tone, `${at}.tone`, NOTE_TONES),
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
        cards: r.list(block.cards, `${at}.cards`, 2, 24, (item, where) => readCard(r, item, where)),
      }
    case 'calculator':
      return {
        type: 'calculator',
        rows: r.list(block.rows, `${at}.rows`, 1, 10, (item, where) => readCostRow(r, item, where)),
      }
    default:
      r.fail(`${at}.type`, `«${block.type}» no es un bloque conocido`)
      return { type: 'text', text: '' }
  }
}

/** The body of a page stored as data. The shape only: what each family owes is its own to check. */
export function readSections(
  r: Reader,
  raw: unknown,
  at: string,
  min = 1,
  max = 12
): PageSectionData[] {
  const sections = r.list(raw, at, min, max, (item, where) => {
    const section = r.object(item, where)
    return compact({
      id: r.id(section.id, `${where}.id`),
      title: r.text(section.title, `${where}.title`, 100),
      intro: r.optional(section.intro, `${where}.intro`, 240),
      blocks: r.list(section.blocks, `${where}.blocks`, 1, 8, (block, blockAt) =>
        readBlock(r, block, blockAt)
      ),
    })
  })
  const ids = sections.map(section => section.id)
  if (new Set(ids).size !== ids.length) r.fail(at, 'dos secciones con el mismo id')
  return sections
}

/** Everything wrong with a body written in a catalogue, in Spanish. Empty when it can ship. */
export function sectionIssues(sections: unknown): string[] {
  const r = new Reader()
  readSections(r, sections, 'sections')
  return r.issues
}

/** Every text of a body, for a length or a search. */
export function sectionTexts(sections: readonly PageSectionData[]): string[] {
  return sections.flatMap(section => [
    section.title,
    section.intro ?? '',
    ...section.blocks.flatMap(block => {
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
          return block.cards.map(card => `${card.title} ${card.note ?? ''}`)
        default:
          return []
      }
    }),
  ])
}

/** The paths of this site a body links to from its cards. */
export const cardPaths = (sections: readonly PageSectionData[]): string[] =>
  sections.flatMap(section =>
    section.blocks.flatMap(block =>
      block.type === 'cards' ? block.cards.flatMap(card => (card.to ? [card.to] : [])) : []
    )
  )

// ── The calculator ───────────────────────────────────────────────────────────────────────────

/** What the reader marked: how many of a fixed price, or how much they pay today. */
export type CostChoice = Readonly<Record<string, number | null | undefined>>

/** How much more a line costs per month, with what the reader said. Zero when it is not theirs. */
export function costRowChange(row: CostRow, chosen: number | null | undefined): number {
  const amount = chosen && Number.isFinite(chosen) && chosen > 0 ? chosen : 0
  return 'pct' in row ? (amount * row.pct) / 100 : amount * (row.after - row.before)
}

export function costChange(
  rows: readonly CostRow[],
  choice: CostChoice
): { month: number; year: number } {
  const month = Math.round(rows.reduce((sum, row) => sum + costRowChange(row, choice[row.id]), 0))
  return { month, year: month * 12 }
}
