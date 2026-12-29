import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-sfc'
import { describe, expect, it } from 'vitest'
import { shareInviteAllowed } from '../../utils/engagement'
import { normalizeSharePath } from '../../utils/sharedLinks'
import { EXCLUDED_ROUTES } from '../../utils/siteNav'

// Every public page can be shared. Until 20/12/2026 the 20 calculators (`/herramientas/<x>`, listed
// in the tools catalog and not in siteNav) and the Instagram business pages (a `cuenta` segment
// read as the private /cuenta) had no share button, while the end-of-page invitation asked for a
// link anyway.
const PAGES = fileURLToPath(new URL('../../pages', import.meta.url))

function routes(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) routes(path, out)
    else if (name.endsWith('.vue')) out.push(path)
  }
  return out
}

/** A page file as a sample URL: `[x]` and `[[x]]` become one plain segment. */
const sampleUrl = (file: string): string =>
  (
    '/' +
    file
      .slice(PAGES.length + 1)
      .replace(/\\/g, '/')
      .replace(/\.vue$/, '')
      .replace(/(^|\/)index$/, '')
      .replace(/\[[^\]]+\]\]?/g, 'ejemplo-1')
  ).replace(/\/$/, '') || '/'

// Private on purpose (a reader's own list) or not a page (a short link needs a real id).
const NOT_SHAREABLE = new Set(['/mi-lista', '/s/ejemplo-1'])

describe('every public page can be shared', () => {
  const pages = routes(PAGES)
    .map(sampleUrl)
    .filter(url => !EXCLUDED_ROUTES.some(r => url === r || url.startsWith(`${r}/`)))
    .filter(url => !NOT_SHAREABLE.has(url))

  it('scans the real page tree', () => {
    expect(pages.length).toBeGreaterThan(300)
    expect(pages).toContain('/herramientas/calculadora-aguinaldo')
  })

  it.each(pages)('%s may be shared', url => {
    expect(normalizeSharePath(url)).not.toBeNull()
  })

  it('the invitation never shows where the button cannot', () => {
    for (const url of [...pages, ...NOT_SHAREABLE, ...EXCLUDED_ROUTES])
      if (shareInviteAllowed(url)) expect(normalizeSharePath(url), url).not.toBeNull()
  })
})

// The rule above only says that the address may be shared. Whether a reader finds the button is
// another matter: until 26/12/2026 some 270 pages, every directory among them, had it nowhere but
// in the footer, under a list that keeps growing (owner, on a phone in /autos-usados-uruguay).
const APP = fileURLToPath(new URL('../../', import.meta.url))

/** Components that bring the button to the page that uses them. */
const CARRIERS: Record<string, string> = {
  ActualidadNotaArticle: 'components/actualidad/NotaArticle.vue',
  CasasComparativa: 'components/CasasComparativa.vue',
  ClosedPage: 'components/closed/Page.vue',
  ContenedoresPage: 'components/contenedores/Page.vue',
  DepositosPage: 'components/depositos/Page.vue',
  TecnologiaPage: 'components/tecnologia/Page.vue',
  ContentPage: 'components/ContentPage.vue',
  ComputadorasDirectory: 'components/computadoras/Directory.vue',
  LandDirectory: 'components/land/Directory.vue',
  JsonPage: 'components/JsonPage.vue',
  JsonPageFrame: 'components/JsonPageFrame.vue',
  DataPage: 'components/DataPage.vue',
  MostViewedPage: 'components/mostViewed/Page.vue',
  PageCrumbs: 'components/PageCrumbs.vue',
  PropertySalesDirectory: 'components/property-sales/Directory.vue',
  RentalsDirectory: 'components/rentals/Directory.vue',
  ToolShell: 'components/ToolShell.vue',
}
const BUTTON = /<ShareButtons\b|<PageCrumbs\b|<ContentPage\b|<JsonPageFrame\b|navigator\.share\b/

/** Nobody passes these on: forms, legal text and the sign-in of an external app. */
const NO_BUTTON = new Set(['/conectar', '/contacto', '/privacidad', '/publicidad', '/terminos'])

interface TemplateNode {
  tag?: string
  props?: { name: string; exp?: { content: string } }[]
  children?: TemplateNode[]
}

/** Every button of the page hangs from a branch drawn when the data did not arrive. */
function onlyOnError(source: string): boolean {
  if (!/<ShareButtons\b/.test(source)) return false
  const places: boolean[] = []
  const visit = (node: TemplateNode, failed: boolean) => {
    const branch = node.props?.find(prop => /^(?:if|else-if)$/.test(prop.name))?.exp?.content
    const here = failed || /(?:^|[^!\w])(?:error|failed)\b|!data\b/.test(branch ?? '')
    if (/^(?:ShareButtons|PageCrumbs|ContentPage)$/.test(node.tag ?? '')) places.push(here)
    node.children?.forEach(child => visit(child, here))
  }
  visit((parse(source).descriptor.template?.ast ?? {}) as TemplateNode, false)
  return places.length > 0 && places.every(Boolean)
}

describe('the share button is on the page, not only in the footer', () => {
  const withButton = (source: string) =>
    BUTTON.test(source) || Object.keys(CARRIERS).some(tag => source.includes(`<${tag}`))
  const files = routes(PAGES)
    .map(file => ({ url: sampleUrl(file), source: readFileSync(file, 'utf8') }))
    .filter(page => normalizeSharePath(page.url) !== null && !NOT_SHAREABLE.has(page.url))

  it.each(Object.entries(CARRIERS))('%s brings it', (_tag, file) => {
    expect(readFileSync(APP + file, 'utf8')).toMatch(BUTTON)
  })

  it('every page a reader may share shows it', () => {
    expect(files.length).toBeGreaterThan(300)
    const missing = files.filter(page => !withButton(page.source)).map(page => page.url)
    expect(missing.sort()).toEqual([...NO_BUTTON].sort())
  })

  // /inmobiliarias-uruguay/<x> had it beside «No encontramos esta inmobiliaria» and nowhere on the
  // page of a real agency.
  it('no page keeps its only button for the error message', () => {
    const only = routes(PAGES)
      .filter(file => onlyOnError(readFileSync(file, 'utf8')))
      .map(sampleUrl)
    expect(only).toEqual([])
    expect(
      onlyOnError('<template><p v-if="error || !data"><ShareButtons /></p><h1 v-else /></template>')
    ).toBe(true)
    expect(
      onlyOnError('<template><p v-if="error" /><div v-else><ShareButtons /></div></template>')
    ).toBe(false)
  })

  // `ShareButtons` draws nothing on an address that may not be shared, and says nothing about it:
  // /oportunidades-reddit asked for the button for two months and never showed it.
  it('no page asks for a button that is never drawn', () => {
    const silent = routes(PAGES)
      .filter(file => /<(?:ShareButtons|PageCrumbs)\b/.test(readFileSync(file, 'utf8')))
      .map(sampleUrl)
      .filter(url => normalizeSharePath(url) === null && !NOT_SHAREABLE.has(url))
    expect(silent).toEqual([])
  })
})
