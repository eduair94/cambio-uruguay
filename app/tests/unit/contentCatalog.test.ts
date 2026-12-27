import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { iconTokens } from '../../modules/mdi-subset'
import { jsonGuides } from '../../contenido/guias'
import themes from '../../contenido/temas.json'
import { blockTexts } from '../../utils/contentBlocks'
import { catalogIssues, compiledCatalog, type ContentCatalog } from '../../utils/contentCatalog'
import { PLACEHOLDER, linkPath } from '../../utils/contentPage'
import type { Guide } from '../../utils/guides'
import { jsonPageIssues, jsonPageLinks, jsonPageTexts, type JsonPage } from '../../utils/jsonPage'
import { richTextLinks } from '../../utils/richText'
import { pageExists } from './helpers/pageExists'

// What is published without a build (docs/app/CONTENIDO_SIN_BUILD.md): the guides, their themes and
// the pages whose body is data. `scripts/publish-content.mjs` asks `catalogIssues` again on the
// server; the rest is asked only here.
const APP = join(__dirname, '..', '..')
const { guides, pages } = compiledCatalog
const read = (file: string) => readFileSync(join(APP, file), 'utf8')

describe('el catálogo que se publica', () => {
  it('no trae errores', () => {
    expect(catalogIssues(compiledCatalog)).toEqual([])
  })

  it('cada archivo de contenido/ está en su índice', () => {
    const listed = (folder: string) =>
      readdirSync(join(APP, 'contenido', folder))
        .filter(file => file !== 'index.ts')
        .map(file => file.replace(/\.ts$/, ''))
        .filter(name => !read(`contenido/${folder}/index.ts`).includes(`'./${name}'`))
    expect({ guias: listed('guias'), paginas: listed('paginas') }).toEqual({
      guias: [],
      paginas: [],
    })
  })

  it('cada guía en JSON tiene su tema', () => {
    const placed = Object.values(themes as Record<string, string[]>).flat()
    expect(jsonGuides.map(guide => guide.slug).filter(slug => !placed.includes(slug))).toEqual([])
  })

  it('los enlaces de los bloques de una guía existen', () => {
    const broken = guides.flatMap(guide =>
      guide.sections
        .flatMap(section => blockTexts(section.blocks ?? []))
        .flatMap(richTextLinks)
        .filter(href => href.startsWith('/') && !pageExists(linkPath(href)))
        .map(href => `/guias/${guide.slug}: ${href}`)
    )
    expect(broken).toEqual([])
  })

  it('las imágenes de las tarjetas existen', () => {
    const images = JSON.stringify(compiledCatalog).matchAll(/"image":"(\/img\/[^"]+)"/g)
    expect(
      [...images].map(([, src]) => src!).filter(src => !existsSync(join(APP, 'public', src)))
    ).toEqual([])
  })

  // The icon font is cut at build time to the icons the source names: one that only a text
  // published without a build uses would be an empty square until the next build.
  it('sólo usa íconos que el sitio ya tiene en su código', () => {
    const code = new Set(
      ['components', 'pages', 'utils', 'server', 'layouts'].flatMap(folder => iconsIn(folder))
    )
    const used = [...iconTokens(JSON.stringify(compiledCatalog))]
    expect(used.length).toBeGreaterThan(3)
    expect(used.filter(icon => !code.has(icon))).toEqual([])
  })
})

const content = new Set(read('scripts/content-paths.txt').split(/\r?\n/))
function iconsIn(folder: string): string[] {
  return readdirSync(join(APP, folder), { withFileTypes: true }).flatMap(entry => {
    const path = `${folder}/${entry.name}`
    if (entry.isDirectory()) return iconsIn(path)
    if (content.has(path) || !/\.(?:vue|ts)$/.test(entry.name)) return []
    return [...iconTokens(read(path))]
  })
}

describe('las páginas en JSON', () => {
  it.each(pages.map(page => [page.path, page] as const))('%s', (path, page) => {
    expect(jsonPageIssues(page)).toEqual([])
    expect(jsonPageLinks(page).filter(link => !pageExists(link))).toEqual([])
    expect(JSON.stringify(page)).not.toContain(PLACEHOLDER)

    const file = `pages${path}.vue`
    expect(existsSync(join(APP, file)), `falta ${file}, que es la ruta`).toBe(true)
    const source = read(file)
    const template = /<template>([\s\S]*?)<\/template>/.exec(source)?.[1]?.trim()
    expect(template, 'la página no dibuja nada más: el texto está en el catálogo').toMatch(
      /^<JsonPage :page="\w+" \/>$/
    )
  })

  it('cada página que usa <JsonPage> está en el catálogo', () => {
    const drawn = readdirSync(join(APP, 'pages'))
      .filter(file => file.endsWith('.vue') && /<JsonPage[\s/>]/.test(read(`pages/${file}`)))
      .map(file => `/${file.replace(/\.vue$/, '')}`)
    expect(drawn.sort()).toEqual(pages.map(page => page.path).sort())
  })

  it('el texto junta todo lo que se lee, para medir y buscar enlaces', () => {
    const page = pages.find(({ path }) => path === '/bono-escolar-uruguay')!
    expect(jsonPageTexts(page).join(' ')).toContain('/estafas-uruguay')
    expect(jsonPageLinks(page)).toContain('/estafas-uruguay')
  })
})

describe('catalogIssues', () => {
  const guide = guides[0]!
  const page = pages[0]!
  const withGuide = (change: object): ContentCatalog => ({
    ...compiledCatalog,
    guides: [{ ...guide, ...change } as Guide, ...guides.slice(1)],
  })
  const withPage = (change: object): ContentCatalog => ({
    ...compiledCatalog,
    pages: [{ ...page, ...change } as JsonPage],
  })
  const section = guide.sections[0]!

  it.each<[string, ContentCatalog, RegExp]>([
    ['pocas guías', { ...compiledCatalog, guides: guides.slice(0, 3), themes: {} }, /sólo trae 3/],
    ['una guía dos veces', { ...compiledCatalog, guides: [...guides, guide] }, /está dos veces/],
    ['una página dos veces', { ...compiledCatalog, pages: [page, page] }, /está dos veces/],
    ['un tema con una guía que no existe', { ...compiledCatalog, themes: { nada: 'x' } }, /nada/],
    ['un slug con mayúsculas', withGuide({ slug: 'Una Guía' }), /minúsculas/],
    ['una guía sin título', withGuide({ title: ' ' }), /falta title/],
    ['una guía sin secciones', withGuide({ sections: [] }), /ninguna sección/],
    ['una fecha que no es un día', withGuide({ updatedAt: '26/12/2026' }), /updatedAt/],
    [
      'un bloque desconocido',
      withGuide({ sections: [{ ...section, blocks: [{ type: 'iframe' }] }] }),
      /no es un bloque conocido/,
    ],
    [
      'una tabla con una celda de menos',
      withGuide({ sections: [{ ...section, table: { headers: ['a', 'b'], rows: [['1']] } }] }),
      /no tiene 2 celdas/,
    ],
    ['una página sin secciones', withPage({ sections: [] }), /sections: no trae ninguna/],
    ['una página sin fuentes', withPage({ sources: [] }), /ninguna fuente/],
    ['HTML en el comienzo', withPage({ lead: 'Ver <b>esto</b>' }), /trae HTML/],
    [
      'dos secciones con el mismo id',
      withPage({ sections: [page.sections[0], page.sections[0]] }),
      /mismo id/,
    ],
  ])('detecta %s', (_name, catalog, expected) => {
    expect(catalogIssues(catalog).join('\n')).toMatch(expected)
  })
})
