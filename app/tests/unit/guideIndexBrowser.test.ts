// @vitest-environment jsdom
// Lo que el índice de guías le manda al NAVEGADOR («carga demora», 3/12/2026).
//
// Medido ese día en la página publicada, con la CPU frenada 4x como un teléfono:
//   - el índice seguía bajando el catálogo entero de guías (dos archivos, 1,47 MB de JS, ~450 KB
//     comprimidos) aunque ningún archivo suyo lo importaba: `guideIndex.ts` tenía un PARÁMETRO
//     llamado `guides`, y el auto-import de Nuxt no distingue un parámetro de un uso — vio el
//     nombre de un export de `utils/guides.ts` y le agregó el import. El test que había leía el
//     fuente («no dice `from '~/utils/guides'`») y por eso pasaba;
//   - cada fila era tres componentes (NuxtLink, RouterLink y un VIcon que en el teléfono ni se
//     ve): ~500 instancias que la página hidrata antes de responder a un toque. Sólo arrancar los
//     VIcon costaba ~0,4 s;
//   - la fecha de cada fila armaba un `Intl.DateTimeFormat` nuevo: ~0,2 s más por 166 filas.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import ts from 'typescript'
import * as vue from 'vue'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { dateLocale, siteTimeZone } from '../../utils/format'
import * as hubsModule from '../../utils/guideHubs'
import type { GuideIndexRow } from '../../utils/guideIndex'
import * as catalogueModule from '../../utils/guides'
import { createSpaLinkHandler } from '../../utils/spaLinks'
import { compileComponent, evaluateComponent } from './helpers/sfc'

const APP = join(dirname(fileURLToPath(import.meta.url)), '../..')
const read = (path: string) => readFileSync(join(APP, path), 'utf8')

// Todo lo que el índice ejecuta en el navegador y es suyo: la página, la lista de filas y sus
// utils. La guía (`pages/guias/[slug].vue`) no está: ésa sí necesita el cuerpo de la guía.
const INDEX_BROWSER_MODULES = [
  'pages/guias/index.vue',
  'components/GuideRowList.vue',
  'utils/guideIndex.ts',
  'utils/assistantPrompt.ts',
  'utils/spaLinks.ts',
  'utils/robotsMeta.ts',
]

describe('el catálogo de guías no viaja con el índice', () => {
  // La MISMA biblioteca y versión con que Nuxt resuelve los auto-imports (la anidada en `nuxt`,
  // no la que npm haya dejado arriba), sobre el módulo ya compilado y sin tipos, que es lo que
  // Vite le entrega: una propiedad `guides?:` de una interfaz no llega hasta ahí, un parámetro sí.
  type Unimport = { injectImports: (code: string, id: string) => Promise<{ code: string }> }
  let autoImports: Unimport

  beforeAll(async () => {
    const nuxtRequire = createRequire(createRequire(import.meta.url).resolve('nuxt/package.json'))
    const { createUnimport } = await import(pathToFileURL(nuxtRequire.resolve('unimport')).href)
    autoImports = createUnimport({
      imports: [
        ...Object.keys(catalogueModule).map(name => ({ name, from: 'catalogue:guides' })),
        ...Object.keys(hubsModule).map(name => ({ name, from: 'catalogue:guideHubs' })),
      ],
      addons: { vueTemplate: true },
    })
  })

  const built = (path: string): string =>
    ts.transpileModule(path.endsWith('.vue') ? compileComponent(path, 'guard') : read(path), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText

  async function injected(path: string): Promise<string[]> {
    const { code } = await autoImports.injectImports(built(path), path)
    return [...code.matchAll(/import \{([^}]+)\} from ['"]catalogue:[a-zA-Z]+['"]/g)].flatMap(
      match => match[1]!.split(',').map(name => name.trim())
    )
  }

  it('la guarda ve el caso que pasó: un parámetro con el nombre de un export del catálogo', async () => {
    const { code } = await autoImports.injectImports(
      'export function rows(guides, hubs) { return guides.map(guide => guide.slug) }',
      'ejemplo.ts'
    )
    expect(code).toContain("from 'catalogue:guides'")
  })

  it.each(INDEX_BROWSER_MODULES)(
    'el auto-import de Nuxt no le agrega el catálogo a %s',
    async path => {
      // Si falla: en ese archivo hay un identificador (parámetro, variable, propiedad abreviada)
      // que se llama igual que un export de `utils/guides.ts` o `utils/guideHubs.ts`. Cambiale el
      // nombre: el import que Nuxt agrega no se usa, pero arrastra 1,47 MB de JS al navegador.
      expect(await injected(path)).toEqual([])
    }
  )

  it('la lista de arriba cubre todo lo que la página y la lista de filas importan', () => {
    for (const file of ['pages/guias/index.vue', 'components/GuideRowList.vue']) {
      const imports = [...read(file).matchAll(/^import (?!type )[^;]*?from '~\/([^']+)'/gm)]
      for (const [, module] of imports)
        expect(INDEX_BROWSER_MODULES, `${file} importa ~/${module}`).toContain(`${module}.ts`)
    }
  })
})

describe('la lista de filas, en marcado plano', () => {
  const compiled = compileComponent('components/GuideRowList.vue', 'guide-row-list')
  const rows: GuideIndexRow[] = [
    {
      slug: 'jubilaciones-2027',
      title: 'Jubilaciones 2027',
      description: 'Cuánto y cuándo aumentan.',
      updatedAt: '2026-12-01',
      theme: 'finanzas',
      themeLabel: 'Finanzas y jubilación',
    },
    {
      slug: 'billete-roto',
      title: 'Billete roto',
      description: 'Se canjea arriba del 60 %.',
      updatedAt: '2026-11-24',
      theme: '',
      themeLabel: '',
    },
  ]

  const apps: vue.App[] = []
  afterEach(() => {
    apps.splice(0).forEach(app => app.unmount())
    document.body.replaceChildren()
  })

  function mountRows(props: Record<string, unknown>, { prefix = '' } = {}) {
    const navigateTo = vi.fn()
    const formatters: Intl.DateTimeFormatOptions[] = []
    const component = evaluateComponent(
      compiled,
      {
        useI18n: () => ({ locale: vue.ref('es') }),
        useLocalePath: () => (to: string) => prefix + to,
        navigateTo,
        dateLocale,
        siteTimeZone,
        Intl: {
          DateTimeFormat: class extends Intl.DateTimeFormat {
            constructor(locale: string, options: Intl.DateTimeFormatOptions) {
              super(locale, options)
              formatters.push(options)
            }
          },
        },
      },
      { '~/utils/spaLinks': { createSpaLinkHandler } }
    )
    const app = vue.createApp(component, props)
    // Si el componente volviera a usarlos, Vue avisaría «Failed to resolve component» y la fila
    // saldría sin enlace: no se registran a propósito.
    const container = document.createElement('div')
    document.body.append(container)
    app.mount(container)
    apps.push(app)
    return { root: container, navigateTo, formatters }
  }

  it('no usa un componente por fila: ni NuxtLink ni VIcon', () => {
    const source = read('components/GuideRowList.vue')
    expect(source).not.toMatch(/<NuxtLink\b/)
    expect(source).not.toMatch(/<VIcon\b/)
    expect(compiled).not.toMatch(/resolveComponent/)
  })

  it('cada fila es un enlace de verdad, con la ruta del idioma', () => {
    const { root } = mountRows({ rows, showTheme: true, showDate: true, rowTestid: 'guide-card' })
    const links = [...root.querySelectorAll<HTMLAnchorElement>('ul.guide-rows > li > a.guide-row')]
    expect(links.map(a => a.getAttribute('href'))).toEqual([
      '/guias/jubilaciones-2027',
      '/guias/billete-roto',
    ])
    expect(links.every(a => a.dataset.testid === 'guide-card')).toBe(true)
    expect(links[0]!.textContent).toContain('Jubilaciones 2027')
    expect(links[0]!.textContent).toContain('Finanzas y jubilación')
    expect(links[0]!.querySelector('.guide-row-date')!.textContent).toBe('1 de diciembre de 2026')

    const english = mountRows({ rows }, { prefix: '/en' })
    expect(english.root.querySelector('a.guide-row')!.getAttribute('href')).toBe(
      '/en/guias/jubilaciones-2027'
    )
  })

  it('la flecha es el mismo ícono de la fuente, sin componente y fuera del lector de pantalla', () => {
    const { root } = mountRows({ rows })
    const arrows = [...root.querySelectorAll('a.guide-row > i.guide-row-arrow')]
    expect(arrows).toHaveLength(2)
    for (const arrow of arrows) {
      expect(arrow.classList.contains('mdi')).toBe(true)
      expect(arrow.classList.contains('mdi-arrow-right')).toBe(true)
      expect(arrow.getAttribute('aria-hidden')).toBe('true')
    }
  })

  it('un clic navega sin recargar; con Ctrl, Cmd o el botón del medio decide el navegador', () => {
    const { root, navigateTo } = mountRows({ rows })
    const title = root.querySelector('a.guide-row .guide-row-title')!

    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    title.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
    expect(navigateTo).toHaveBeenCalledExactlyOnceWith('/guias/jubilaciones-2027')

    // jsdom no navega: el listener de abajo sólo evita su aviso de «no implementado».
    root.addEventListener('click', event => event.preventDefault())
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { button: 1 }]) {
      let prevented = true
      const modified = new MouseEvent('click', { bubbles: true, cancelable: true, ...init })
      root
        .querySelector('ul')!
        .addEventListener('click', event => (prevented = event.defaultPrevented), { once: true })
      title.dispatchEvent(modified)
      expect(prevented, JSON.stringify(init)).toBe(false)
    }
    expect(navigateTo).toHaveBeenCalledOnce()
  })

  it('arma UN formateador de fechas para toda la lista, no uno por fila', () => {
    const many = Array.from({ length: 166 }, (_, i) => ({
      ...rows[0]!,
      slug: `guia-${i}`,
      updatedAt: `2026-${String((i % 12) + 1).padStart(2, '0')}-15`,
    }))
    const { root, formatters } = mountRows({ rows: many, showDate: true })
    expect(root.querySelectorAll('.guide-row-date')).toHaveLength(166)
    expect(formatters).toHaveLength(1)
    expect(formatters[0]).toMatchObject({ timeZone: 'UTC', month: 'long' })
  })

  it('sin fecha pedida no arma ninguno', () => {
    const { root, formatters } = mountRows({ rows })
    expect(root.querySelector('.guide-row-date')).toBeNull()
    expect(formatters).toHaveLength(0)
  })
})
