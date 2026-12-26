import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { contentPageIssues } from '../../utils/contentPage'
import { sectionIssues } from '../../utils/pageBlocks'
import { PLACEHOLDER, briefIssues, planPage } from '../../scripts/lib/new-page.mjs'

// `npm run new:page` against the registries as they are today: if one changes shape, this fails and
// not the next person who creates a page. Nothing is written.

const REPO = join(__dirname, '..', '..', '..')
const read = (path: string) =>
  existsSync(join(REPO, path)) ? readFileSync(join(REPO, path), 'utf8') : null

const brief = {
  path: '/una-pagina-que-no-existe-uruguay',
  topic: 'pageThatDoesNotExist',
  h1: "Una página d'ejemplo",
  title: 'Una página',
  description: 'La respuesta primero, con la cifra, y del largo que Google muestra entero.',
  eyebrow: 'TRÁMITES',
  icon: 'mdi-file',
  section: 'paperwork',
  navLabel: { es: 'Una página', en: 'A page', pt: 'Uma página' },
  keywords: ['una pagina'],
  hub: { slug: 'dolar-y-casas-de-cambio-uruguay', description: 'Un ejemplo.' },
  sources: [{ label: 'Ley 1', url: 'https://www.impo.com.uy/1' }],
  queries: ['una pagina uruguay'],
  hypothesis: 'Ninguna.',
}

interface PlannedFile {
  path: string
  content: string
  created: boolean
}
const plan = planPage(brief, read, '2026-12-22') as PlannedFile[]
const planned = (path: string) => plan.find(file => file.path === path)!.content

function syntaxErrors(path: string, content: string): unknown[] {
  const { diagnostics } = ts.transpileModule(content, { reportDiagnostics: true, fileName: path })
  return diagnostics ?? []
}

describe('npm run new:page', () => {
  it('crea la página, su catálogo y su test', () => {
    expect(plan.filter(file => file.created).map(file => file.path)).toEqual([
      'app/pages/una-pagina-que-no-existe-uruguay.vue',
      'app/utils/pageThatDoesNotExist.ts',
      'app/tests/unit/pageThatDoesNotExist.test.ts',
    ])
    expect(planned('app/utils/pageThatDoesNotExist.ts')).toContain(PLACEHOLDER)
  })

  it('con el brief completo, el objeto de la página ya pasa el control', async () => {
    const full = {
      ...brief,
      lead: 'La respuesta.',
      faqs: [{ id: 'una', question: '¿Una?', answer: 'Sí.' }],
      related: [{ to: '/carne-de-salud-uruguay', label: 'Carné de salud' }],
    }
    const catalogue = (planPage(full, read, '2026-12-22') as PlannedFile[])[1]!.content
    // The catalogue only imports types, so its JavaScript stands alone.
    const { outputText } = ts.transpileModule(catalogue, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    })
    const { PAGE_THAT_DOES_NOT_EXIST_PAGE } = await import(
      /* @vite-ignore */ `data:text/javascript,${encodeURIComponent(outputText)}`
    )
    expect(contentPageIssues(PAGE_THAT_DOES_NOT_EXIST_PAGE)).toEqual([])
  })

  it('con el cuerpo en el brief, la página sale entera y sin nada que escribir', async () => {
    const sections = [
      {
        id: 'cual-te-toca',
        title: 'Cuál te toca',
        blocks: [
          {
            type: 'cards',
            cards: [
              { title: 'Costa', image: '/img/grabados/rambla.webp', value: '$ 502' },
              { title: "Mar d'altura", to: '/carne-de-salud-uruguay' },
            ],
          },
          { type: 'text', text: 'Texto con **negrita**.' },
        ],
      },
    ]
    const [page, catalogue] = planPage({ ...brief, sections }, read, '2026-12-22') as PlannedFile[]
    expect(page!.content).not.toContain(PLACEHOLDER)
    expect(page!.content).toContain('<PageBlocks :sections="PAGE_THAT_DOES_NOT_EXIST_SECTIONS" />')
    expect(page!.content).toContain(
      'PAGE_THAT_DOES_NOT_EXIST_PAGE, PAGE_THAT_DOES_NOT_EXIST_SECTIONS'
    )
    const { outputText } = ts.transpileModule(catalogue!.content, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    })
    const written = await import(
      /* @vite-ignore */ `data:text/javascript,${encodeURIComponent(outputText)}`
    )
    expect(written.PAGE_THAT_DOES_NOT_EXIST_SECTIONS).toEqual(sections)
    expect(sectionIssues(sections)).toEqual([])
  })

  it('todo lo que escribe se puede leer', () => {
    for (const { path, content } of plan) {
      if (path.endsWith('.json')) expect(() => JSON.parse(content), path).not.toThrow()
      if (path.endsWith('.ts')) expect(syntaxErrors(path, content), path).toEqual([])
    }
  })

  it('sólo agrega: ninguna línea de un registro cambia', () => {
    for (const { path, content, created } of plan) {
      if (created) continue
      const after = new Set(content.split('\n').map(line => line.replace(/,\s*$/, '')))
      const lost = read(path)!
        .split('\n')
        .filter(line => !after.has(line.replace(/,\s*$/, '')))
      expect(lost, path).toEqual([])
    }
  })

  it('la registra en el menú, los idiomas, el tema, el tramo y el libro de cambios', () => {
    const menu = planned('app/utils/siteNav.ts')
    const section = menu.slice(menu.indexOf("id: 'paperwork'"), menu.indexOf("id: 'tools'"))
    expect(section).toContain(`to: '${brief.path}'`)
    expect(JSON.parse(planned('app/i18n/locales/json/pt.json')).nav[brief.topic]).toBe('Uma página')
    expect(planned('app/utils/guideHubs.ts')).toContain(`to: '${brief.path}'`)
    expect(planned('classes/revenueplan/value.ts')).toContain(`"${brief.path}"`)
    expect(JSON.parse(planned('docs/seo/experiments.json')).experiments.at(-1)).toMatchObject({
      routes: [brief.path],
      shippedOn: '2026-12-22',
    })
  })

  it('crea los componentes propios que pide el brief y los pone en la página', () => {
    const files = planPage(
      { ...brief, components: ['CostCalculator'] },
      read,
      '2026-12-22'
    ) as PlannedFile[]
    const own = files.find(
      file =>
        file.path === 'app/components/pageThatDoesNotExist/PageThatDoesNotExistCostCalculator.vue'
    )
    expect(own?.content).toContain(PLACEHOLDER)
    expect(files[0]!.content).toMatch(/free>\s*<PageThatDoesNotExistCostCalculator \/>/)
    expect(briefIssues({ ...brief, components: ['cost-calculator'] }).join()).toContain(
      'PascalCase'
    )
  })

  it('no pisa una página que existe', () => {
    const existing = { ...brief, path: '/carne-de-salud-uruguay' }
    expect(() => planPage(existing, read, '2026-12-22')).toThrow('ya existe')
  })

  it('dice todo lo que le falta al brief de una vez', () => {
    expect(briefIssues({ path: '/Mal/' }).length).toBeGreaterThan(8)
    expect(briefIssues(brief)).toEqual([])
  })
})
