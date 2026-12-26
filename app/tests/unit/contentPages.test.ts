import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  PLACEHOLDER,
  contentPageIssues,
  linkPath,
  type ContentPageMeta,
} from '../../utils/contentPage'
import { cardPaths, sectionIssues, type PageSectionData } from '../../utils/pageBlocks'
import { frameIssues, showsPicture } from './helpers/pageKit'
import WITHOUT_PICTURES from './contentPages.withoutPictures.json'
import { routeExists } from './helpers/socialCopy'

// Every page built with `<ContentPage>`, checked with its real values. Nothing to register: the test
// finds the page, follows the import of the object it passes and runs the validator over it.
//
// If CI sent you here, the message names the page and what is wrong with its object. The recipe is
// docs/app/PAGINAS_DE_CONTENIDO.md.

const APP = join(__dirname, '..', '..')
const PAGES = join(APP, 'pages')
const COMPONENTS = join(APP, 'components')

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(full)
    return entry.name.endsWith('.vue') ? [full] : []
  })
}

const read = (file: string) => readFileSync(file, 'utf8')
const kitPages = vueFiles(PAGES)
  .filter(file => /<ContentPage[\s/>]/.test(read(file)))
  .map(file => relative(PAGES, file).replaceAll('\\', '/'))

/** One page per item of a collection: its object is built from data, by a function with its own test. */
const isFamily = (file: string) => file.includes('[')
const cataloguePages = kitPages.filter(file => !isFamily(file))

const withoutComments = (source: string) => source.replace(/<!--[\s\S]*?-->/g, '')

/** Every component of the site by the tag a page writes: `cars/CarCard.vue` is `CarCard`, and
 *  `solar/CalcForm.vue` is `SolarCalcForm`. */
const COMPONENT_FILES = new Map(
  vueFiles(COMPONENTS).flatMap(file => {
    const [name, ...folders] = relative(COMPONENTS, file)
      .replaceAll('\\', '/')
      .replace(/(?:\.client|\.server)?\.vue$/, '')
      .split('/')
      .reverse()
    const prefix = folders
      .reverse()
      .flatMap(folder => folder.split('-'))
      .map(part => part.charAt(0).toUpperCase() + part.slice(1))
      .join('')
    return [
      [name!, file],
      [`${prefix}${name}`, file],
    ] as [string, string][]
  })
)

/** The site's components a page uses, by tag, without their comments. */
const componentsOf = (source: string) =>
  new Map(
    [...source.matchAll(/<([A-Z]\w+)/g)]
      .filter(([, tag]) => COMPONENT_FILES.has(tag!))
      .map(([, tag]) => [tag!, withoutComments(read(COMPONENT_FILES.get(tag!)!))])
  )

/** `alquiler/[departamento]/index.vue` → a pattern: a link to one value of a family is a real page. */
const FAMILIES = vueFiles(PAGES)
  .map(file => relative(PAGES, file).replaceAll('\\', '/'))
  .filter(file => file.includes('['))
  .map(file => {
    const route = file.replace(/(?:\/index)?\.vue$/, '').replace(/\[[^\]]+\]/g, '[^/]+')
    return new RegExp(`^/${route}$`)
  })
const exists = (path: string) =>
  routeExists(path) || (!path.startsWith('/guias/') && FAMILIES.some(family => family.test(path)))

/** What a page imports from its catalogue, by name. */
async function catalogueExport(file: string, name: string): Promise<unknown> {
  const from = [
    ...read(join(PAGES, file)).matchAll(/import\s*\{([^}]*)\}\s*from\s*'~\/(utils\/[^']+)'/g),
  ].find(([, names]) => names!.split(',').some(item => item.trim() === name))?.[2]
  if (!from) throw new Error(`${file}: importá ${name} desde su catálogo en ~/utils`)
  return ((await import(join(APP, `${from}.ts`))) as Record<string, unknown>)[name]
}

/** The body of a page written as data: what it passes to `<PageBlocks :sections="X">`. */
async function pageSections(file: string): Promise<readonly PageSectionData[]> {
  const names = [
    ...read(join(PAGES, file)).matchAll(/<PageBlocks\s[^>]*?:sections="([A-Z][A-Z0-9_]*)"/g),
  ]
  const bodies = await Promise.all(names.map(([, name]) => catalogueExport(file, name!)))
  return bodies.flat() as PageSectionData[]
}

/** The object a page passes to `<ContentPage :page="X">`, loaded from the catalogue it imports. */
async function pageObject(file: string): Promise<ContentPageMeta> {
  const source = read(join(PAGES, file))
  const name = /<ContentPage\s[^>]*?:page="([A-Z][A-Z0-9_]*)"/.exec(source)?.[1]
  if (!name)
    throw new Error(`${file}: <ContentPage> recibe :page="NOMBRE_PAGE", una constante del catálogo`)
  return (await catalogueExport(file, name)) as ContentPageMeta
}

describe('las páginas de contenido', () => {
  it('se encuentran solas', () => {
    expect(kitPages).toContain('renovar-cedula-de-identidad-uruguay.vue')
  })

  it.each(cataloguePages)('%s publica un objeto sin errores', async file => {
    const page = await pageObject(file)
    expect(contentPageIssues(page)).toEqual([])
    expect(page.path, 'la ruta del objeto es la del archivo').toBe(
      `/${file.replace(/\.vue$/, '').replace(/\/index$/, '')}`
    )
  })

  it.each(cataloguePages)('%s sólo enlaza páginas que existen', async file => {
    const page = await pageObject(file)
    const links = [
      ...(page.related ?? []).map(link => link.to),
      ...(page.parents ?? []).map(parent => parent.path),
      ...(page.faqs ?? []).flatMap(faq => (faq.link ? [faq.link.to] : [])),
      ...cardPaths(await pageSections(file)),
    ]
    expect(links.map(linkPath).filter(path => !exists(path))).toEqual([])
  })

  it('un cuerpo escrito como datos cumple el esquema', async () => {
    for (const file of cataloguePages) {
      const sections = await pageSections(file)
      if (sections.length) expect(sectionIssues(sections), file).toEqual([])
    }
  })

  // The owner's floor for a new page (26/12/2026): the reader sees what the page is about, in cards
  // with a photo (`<PhotoTiles>`, or a `cards` block) or an image of its own. The list holds the
  // pages from before and only shrinks: a page leaves it when it gets its picture. A new one goes in
  // only when nothing about its subject can be shown, and the PR says why.
  it('muestran de qué hablan: una foto o una imagen', async () => {
    const without: string[] = []
    for (const file of cataloguePages) {
      const source = withoutComments(read(join(PAGES, file)))
      if (!showsPicture(source, componentsOf(source), await pageSections(file))) without.push(file)
    }
    expect(without.sort()).toEqual(WITHOUT_PICTURES)
  })

  it.each(kitPages)('%s usa el marco sin repetirlo ni dejarlo a medias', async file => {
    const page = isFamily(file) ? null : await pageObject(file)
    const source = withoutComments(read(join(PAGES, file)))
    expect(
      frameIssues({
        source,
        components: componentsOf(source),
        faqs: !!page?.faqs?.length,
        related: !!page?.related?.length,
      })
    ).toEqual([])
  })

  it.each(kitPages)('%s no deja nada sin escribir, ni en sus componentes', file => {
    const source = read(join(PAGES, file))
    const files = new Map([[file, source], ...componentsOf(source)])
    expect(
      [...files].filter(([, code]) => code.includes(PLACEHOLDER)).map(([name]) => name)
    ).toEqual([])
  })
})

describe('frameIssues', () => {
  const issues = (body: string, components: [string, string][] = []) =>
    frameIssues({
      source: `<ContentPage :page="X_PAGE">${body}</ContentPage>`,
      components: new Map(components),
      faqs: true,
      related: false,
    })

  it.each<[string, string, [string, string][]]>([
    [
      'cualquier componente en el cuerpo',
      '<MyMap /><PageSection free><MyChart /></PageSection>',
      [],
    ],
    ['un encabezado propio', '<template #head><PageHead title="X" /></template>', []],
    [
      'un encabezado que dibuja un componente suyo',
      '<template #head><MyHero /></template>',
      [['MyHero', '<template><h1>X</h1></template>']],
    ],
    [
      'un pie en otro orden, completo',
      '<template #foot><PageSources :sources="S" /><MyMap /><FaqSection :items="F" /></template>',
      [],
    ],
  ])('acepta %s', (_name, body, components) => {
    expect(issues(body, components)).toEqual([])
  })

  it.each<[string, string, RegExp]>([
    ['dos encabezados', '<PageHead title="X" />', /#head/],
    ['un encabezado propio sin h1', '<template #head><MyHero /></template>', /ningún h1/],
    ['un pie sin fuentes', '<template #foot><FaqSection :items="F" /></template>', /PageSources/],
    [
      'un pie sin preguntas',
      '<template #foot><PageSources :sources="S" /></template>',
      /FaqSection/,
    ],
    ['las fuentes dos veces', '<PageSources :sources="S" />', /repite las fuentes/],
    ['SEO a mano', '<script setup>useSeoMeta({})</script>', /SEO a mano/],
  ])('detecta %s', (_name, body, expected) => {
    expect(issues(body).join('\n')).toMatch(expected)
  })
})

describe('contentPageIssues', () => {
  const ok: ContentPageMeta = {
    path: '/una-pagina-uruguay',
    title: 'Una página',
    description:
      'Una descripción con la respuesta adelante, del largo que Google muestra entero en la búsqueda.',
    h1: 'Una página',
    eyebrow: 'TRÁMITES',
    icon: 'mdi-file',
    verifiedAt: '2026-12-22',
    sources: [{ label: 'Una ley', url: 'https://www.impo.com.uy/ley' }],
  }
  const issuesOf = (change: Partial<ContentPageMeta>) => contentPageIssues({ ...ok, ...change })

  it('no objeta una página bien armada', () => {
    expect(contentPageIssues(ok)).toEqual([])
  })

  it.each<[string, Partial<ContentPageMeta>, RegExp]>([
    ['una ruta con barra final', { path: '/una-pagina/' }, /ruta/],
    ['un título que Google corta', { title: 'x'.repeat(44) }, /título mide 61/],
    ['una descripción larga', { description: 'x'.repeat(156) }, /descripción mide 156/],
    ['una descripción vacía', { description: '' }, /descripción mide 0/],
    ['un rótulo en minúsculas', { eyebrow: 'Trámites' }, /mayúsculas/],
    ['un ícono que no es mdi', { icon: 'file' }, /ícono/],
    ['una fecha que no existe', { verifiedAt: '2026-13-40' }, /verifiedAt/],
    ['una página sin fuentes', { sources: [] }, /ninguna fuente/],
    ['una fuente relativa', { sources: [{ label: 'Ley', url: '/ley' }] }, /URL absoluta/],
    ['una fuente repetida', { sources: [...ok.sources, ...ok.sources] }, /dos veces/],
    [
      'dos preguntas con el mismo id',
      {
        faqs: [
          { id: 'a', question: '¿Uno?', answer: 'Uno.' },
          { id: 'a', question: '¿Dos?', answer: 'Dos.' },
        ],
      },
      /«a» se repite/,
    ],
    [
      'HTML en una respuesta',
      { faqs: [{ id: 'a', question: '¿Uno?', answer: 'Ver <a href="/x">esto</a>.' }] },
      /texto plano/,
    ],
    [
      'un enlace a sí misma',
      { related: [{ to: '/una-pagina-uruguay#costo', label: 'Costo' }] },
      /propia página/,
    ],
    [
      'un enlace externo en «Seguí por acá»',
      { related: [{ to: 'https://x.uy', label: 'X' }] },
      /ruta interna/,
    ],
  ])('detecta %s', (_name, change, expected) => {
    expect(issuesOf(change).join('\n')).toMatch(expected)
  })
})
