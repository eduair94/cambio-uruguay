// The articles of /actualidad: a piece of news in Uruguay told by what it does to the reader's money
// or work. They are DATA (collection `actualidadnotas`), published through
// `POST /api/actualidad/publish` without a build, so what a unit test checks for an editorial page is
// checked here, by `parseNota`, every time one is published. Guide: docs/app/ACTUALIDAD.md.
//
// PURE module: no Vue or Nuxt, relative imports only. The page, the API and the tests share it.

import {
  BlockReader,
  SOCIAL_HOSTS,
  blockTexts,
  compactFields,
  readBlock,
  readStat,
  sourceHost,
  type BlockStat,
  type ContentBlock,
  type CostRow,
} from './contentBlocks'
import { contentPageIssues, linkPath, type ContentPageMeta, type PageLink } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'
import { plainRichText, richTextLinks } from './richText'

export const ACTUALIDAD_PATH = '/actualidad'
export const notaPath = (slug: string): string => `${ACTUALIDAD_PATH}/${slug}`

export const NOTA_TOPICS = {
  tarifas: { label: 'Tarifas públicas', icon: 'mdi-flash-outline' },
  trabajo: { label: 'Trabajo y sueldos', icon: 'mdi-briefcase-outline' },
  bancos: { label: 'Bancos y billeteras', icon: 'mdi-bank-outline' },
  seguridad: { label: 'Seguridad digital', icon: 'mdi-shield-alert-outline' },
  impuestos: { label: 'Impuestos', icon: 'mdi-file-percent-outline' },
  consumo: { label: 'Precios y consumo', icon: 'mdi-cart-outline' },
  vivienda: { label: 'Vivienda', icon: 'mdi-home-outline' },
  transporte: { label: 'Transporte', icon: 'mdi-bus' },
  jubilaciones: { label: 'Jubilaciones y BPS', icon: 'mdi-account-clock-outline' },
  economia: { label: 'Economía', icon: 'mdi-chart-line' },
} as const
export type NotaTopic = keyof typeof NOTA_TOPICS

export const isNotaTopic = (value: unknown): value is NotaTopic =>
  typeof value === 'string' && Object.hasOwn(NOTA_TOPICS, value)

/** `oficial`: who decides or measures it. `prensa`: a news outlet. `datos`: a dataset or a study. */
export const NOTA_SOURCE_KINDS = ['oficial', 'prensa', 'datos'] as const
export type NotaSourceKind = (typeof NOTA_SOURCE_KINDS)[number]

export interface NotaSource extends PageSource {
  readonly publisher: string
  readonly kind: NotaSourceKind
  /** ISO day it was read. */
  readonly readAt: string
}

export interface NotaSection {
  /** The anchor: short, in Spanish, never changed. */
  readonly id: string
  readonly title: string
  readonly intro?: string
  readonly blocks: readonly ContentBlock[]
}

/** What whoever publishes sends. The dates of publication are the server's. */
export interface NotaInput {
  readonly slug: string
  readonly topic: NotaTopic
  readonly title: string
  readonly description: string
  readonly h1: string
  /** The answer first. Bold and links allowed. */
  readonly lead: string
  readonly verifiedAt: string
  /** The story is still moving: the page says so. */
  readonly developing?: boolean
  readonly stats?: readonly BlockStat[]
  readonly sections: readonly NotaSection[]
  readonly faqs?: readonly FaqItem[]
  readonly related?: readonly PageLink[]
  readonly sources: readonly NotaSource[]
  /** The text of its tweet, without the address. Without it nothing is tweeted. */
  readonly tweet?: string
}

export interface NotaUpdate {
  /** ISO instant. */
  readonly at: string
  readonly text: string
}

export interface Nota extends NotaInput {
  readonly publishedAt: string
  readonly updatedAt: string
  readonly updates: readonly NotaUpdate[]
}

/** What a list needs. */
export type NotaSummary = Pick<
  Nota,
  'slug' | 'topic' | 'title' | 'h1' | 'description' | 'publishedAt' | 'updatedAt'
> & { readonly developing: boolean; readonly sources: readonly NotaSource[] }

/** The section every article has to have: it is the reason the family exists. */
export const IMPACT_SECTION = 'como-te-afecta'
/** The server publishes at most this many new articles per Montevideo day. */
export const MAX_NEW_NOTAS_PER_DAY = 3
/** The check of the facts can be this many days old when the article is published. */
export const MAX_VERIFIED_AGE_DAYS = 3
export const MAX_TWEET = 250
/** Under this there is a headline, not an article. */
export const MIN_NOTA_TEXT = 1200

const DAY_MS = 86_400_000

function readSource(r: BlockReader, raw: unknown, at: string): NotaSource {
  const source = r.object(raw, at)
  const url = r.text(source.url, `${at}.url`, 500)
  if (SOCIAL_HOSTS.test(sourceHost(url)))
    r.fail(at, `${url} es una red social: es una pista, no una fuente`)
  return {
    label: r.text(source.label, `${at}.label`, 200),
    url,
    publisher: r.text(source.publisher, `${at}.publisher`, 80),
    kind: r.oneOf(source.kind, `${at}.kind`, NOTA_SOURCE_KINDS),
    readAt: r.day(source.readAt, `${at}.readAt`),
  }
}

/** Every text of the body, for a length or a search. */
export function notaTexts(nota: Pick<NotaInput, 'lead' | 'sections'>): string[] {
  return [
    nota.lead,
    ...nota.sections.flatMap(section => [
      section.title,
      section.intro ?? '',
      ...blockTexts(section.blocks),
    ]),
  ]
}

/** The paths of this site the article links to: whoever publishes checks that they answer. */
export function notaInternalLinks(nota: NotaInput): string[] {
  const inline = notaTexts(nota).flatMap(richTextLinks)
  const blocks = [
    ...inline,
    ...(nota.related ?? []).map(link => link.to),
    ...(nota.faqs ?? []).flatMap(faq => (faq.link ? [faq.link.to] : [])),
  ]
  return [...new Set(blocks.filter(href => href.startsWith('/')).map(linkPath))]
}

/** The object `<ContentPage>` draws. */
export function notaPage(nota: NotaInput & Partial<Nota>): ContentPageMeta {
  const topic = NOTA_TOPICS[nota.topic]
  return {
    path: notaPath(nota.slug),
    title: nota.title,
    description: nota.description,
    h1: nota.h1,
    eyebrow: topic?.label.toUpperCase() ?? '',
    icon: topic?.icon ?? '',
    parents: [{ label: 'Actualidad', path: ACTUALIDAD_PATH }],
    verifiedAt: nota.verifiedAt,
    publishedAt: nota.publishedAt,
    updatedAt: nota.updatedAt,
    sources: nota.sources,
    ...(nota.faqs?.length ? { faqs: nota.faqs } : {}),
    ...(nota.related?.length ? { related: nota.related } : {}),
  }
}

const isoDay = (now: Date): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo' }).format(now)

/** What the shape cannot say: who backs the facts, how fresh they are and what the article owes. */
function editorialIssues(nota: NotaInput, now: Date): string[] {
  const issues: string[] = []
  const hosts = new Set(nota.sources.map(source => sourceHost(source.url)))
  const official = nota.sources.some(source => source.kind !== 'prensa')
  const needed = official ? 2 : 3
  if (hosts.size < needed)
    issues.push(
      official
        ? 'sources: hacen falta dos sitios distintos'
        : 'sources: sin una fuente oficial hacen falta tres medios distintos'
    )
  if (!nota.sections.some(section => section.id === IMPACT_SECTION))
    issues.push(`sections: falta la sección «${IMPACT_SECTION}»: qué cambia para quien lee`)

  const today = Date.parse(isoDay(now))
  const age = (today - Date.parse(nota.verifiedAt)) / DAY_MS
  if (age < 0) issues.push('verifiedAt: es un día que todavía no llegó')
  if (age > MAX_VERIFIED_AGE_DAYS)
    issues.push(`verifiedAt: los datos se revisaron hace ${age} días: volvé a leer las fuentes`)
  if (nota.sources.some(source => Date.parse(source.readAt) > today))
    issues.push('sources: una fuente dice que se leyó en un día que todavía no llegó')

  const length = notaTexts(nota).map(plainRichText).join(' ').length
  if (length < MIN_NOTA_TEXT)
    issues.push(
      `sections: ${length} caracteres es un titular, no una nota (mínimo ${MIN_NOTA_TEXT})`
    )

  const ids = nota.sections.map(section => section.id)
  if (new Set(ids).size !== ids.length) issues.push('sections: dos secciones con el mismo id')
  if (/https?:\/\//.test(nota.tweet ?? '')) issues.push('tweet: la dirección se agrega sola')
  return issues
}

/** An article ready to store, or everything wrong with it, in Spanish. */
export function parseNota(raw: unknown, now: Date): { nota: NotaInput; issues: string[] } {
  const r = new BlockReader()
  const body = r.object(raw, 'nota')
  if (!isNotaTopic(body.topic))
    r.fail('topic', `«${body.topic}» no es ${Object.keys(NOTA_TOPICS).join(', ')}`)

  const nota: NotaInput = compactFields({
    slug: r.id(body.slug, 'slug'),
    topic: body.topic as NotaTopic,
    title: r.text(body.title, 'title', 80),
    description: r.text(body.description, 'description', 200),
    h1: r.text(body.h1, 'h1', 120),
    lead: r.rich(body.lead, 'lead', 500),
    verifiedAt: r.day(body.verifiedAt, 'verifiedAt'),
    developing: body.developing === true ? true : undefined,
    stats: body.stats
      ? r.list(body.stats, 'stats', 2, 4, (item, at) => readStat(r, item, at))
      : undefined,
    sections: r.list(body.sections, 'sections', 2, 10, (item, at) => {
      const section = r.object(item, at)
      return compactFields({
        id: r.id(section.id, `${at}.id`),
        title: r.text(section.title, `${at}.title`, 100),
        intro: r.optional(section.intro, `${at}.intro`, 240),
        blocks: r.list(section.blocks, `${at}.blocks`, 1, 8, (block, where) =>
          readBlock(r, block, where)
        ),
      })
    }),
    faqs: body.faqs
      ? r.list(body.faqs, 'faqs', 2, 8, (item, at) => {
          const faq = r.object(item, at)
          return {
            id: r.id(faq.id, `${at}.id`),
            question: r.text(faq.question, `${at}.question`, 160),
            answer: r.text(faq.answer, `${at}.answer`, 700),
          }
        })
      : undefined,
    related: body.related
      ? r.list(body.related, 'related', 1, 6, (item, at) => {
          const link = r.object(item, at)
          return compactFields({
            to: r.text(link.to, `${at}.to`, 160),
            label: r.text(link.label, `${at}.label`, 90),
            note: r.optional(link.note, `${at}.note`, 140),
          })
        })
      : undefined,
    sources: r.list(body.sources, 'sources', 2, 15, (item, at) => readSource(r, item, at)),
    tweet: r.optional(body.tweet, 'tweet', MAX_TWEET),
  })

  // The shape first: the rules below read fields that may not be there yet.
  if (r.issues.length) return { nota, issues: r.issues }
  return { nota, issues: [...contentPageIssues(notaPage(nota)), ...editorialIssues(nota, now)] }
}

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
