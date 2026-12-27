// Everything the site publishes without a build, in one object: the guides, the theme of each one and
// the pages of `contenido/paginas`. The build carries it compiled. When a change touches only content,
// `scripts/publish-content.mjs` writes the new one as JSON on the server and the running app reads
// it (`server/utils/liveContent.ts`). docs/app/CONTENIDO_SIN_BUILD.md.
//
// Only the server and that script import it: it is the text of every guide. PURE module.

import { jsonPages } from '../contenido/paginas'
import { readBlock, BlockReader } from './contentBlocks'
import { guideHubs } from './guideHubs'
import { guides, type Guide } from './guides'
import { jsonPageIssues, type JsonPage } from './jsonPage'

export interface ContentCatalog {
  readonly guides: readonly Guide[]
  /** Guide slug → slug of its theme (`utils/guideHubs.ts`). */
  readonly themes: Readonly<Record<string, string>>
  readonly pages: readonly JsonPage[]
}

export const compiledCatalog: ContentCatalog = {
  guides,
  themes: Object.fromEntries(
    guideHubs.flatMap(hub => hub.guideSlugs.map(slug => [slug, hub.slug] as const))
  ),
  pages: jsonPages,
}

/** Less than this is not the catalogue: it is a module that failed to load half of it. */
export const MIN_GUIDES = 100

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

function guideIssues(guide: Guide): string[] {
  const issues: string[] = []
  const slug = guide.slug
  if (!SLUG.test(slug ?? '')) issues.push('el slug va en minúsculas y con guiones')
  for (const field of ['title', 'description', 'tag'] as const)
    if (!guide[field]?.trim()) issues.push(`falta ${field}`)
  if (!ISO_DAY.test(guide.updatedAt ?? '')) issues.push('updatedAt no es un día AAAA-MM-DD')
  if (!guide.sections?.length) issues.push('no trae ninguna sección')
  const reader = new BlockReader()
  guide.sections?.forEach((section, index) => {
    if (!section.heading?.trim() || !section.body?.trim())
      issues.push(`la sección ${index} no tiene título o texto`)
    section.blocks?.forEach((block, n) =>
      readBlock(reader, block, `sections[${index}].blocks[${n}]`, 'repo')
    )
    const columns = section.table?.headers.length
    if (section.table?.rows.some(row => row.length !== columns))
      issues.push(`una fila de la tabla de la sección ${index} no tiene ${columns} celdas`)
  })
  return [...issues, ...reader.issues].map(issue => `/guias/${slug}: ${issue}`)
}

function repeated(values: readonly string[]): string[] {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))]
}

/** What keeps a catalogue from being published, in Spanish. The unit tests ask for much more. */
export function catalogIssues(catalog: ContentCatalog): string[] {
  const slugs = catalog.guides.map(guide => guide.slug)
  const known = new Set(slugs)
  const issues = catalog.guides.flatMap(guideIssues)
  if (slugs.length < MIN_GUIDES) issues.push(`sólo trae ${slugs.length} guías`)
  for (const slug of repeated(slugs)) issues.push(`la guía ${slug} está dos veces`)
  for (const path of repeated(catalog.pages.map(page => page.path)))
    issues.push(`la página ${path} está dos veces`)
  for (const slug of Object.keys(catalog.themes))
    if (!known.has(slug)) issues.push(`un tema lista la guía ${slug}, que no existe`)
  return [...issues, ...catalog.pages.flatMap(page => jsonPageIssues(page))]
}
