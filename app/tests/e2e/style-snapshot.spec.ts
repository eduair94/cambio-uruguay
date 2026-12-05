import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from '@playwright/test'

// Prueba de que un refactor de estilos no cambió nada que se vea (docs/app/ESTILOS.md).
//
// Abre cada ruta de `style-snapshot.routes.json` a 360 y 1280 px, en tema claro y oscuro, con
// movimiento reducido, y guarda el estilo COMPUTADO de cada elemento visible (más su `::after`
// cuando tiene contenido) en `test-results/style-snapshot/`. Se corre sobre la base y sobre la
// rama con el build de producción del CI y se comparan los dos artefactos:
//   gh workflow run e2e.yml --ref <rama> -f spec=tests/e2e/style-snapshot.spec.ts
// En `nuxt dev` el orden de las capas no es el de producción: no sirve para esto.
//
// Sólo corre cuando se lo pide por nombre: no es una prueba con veredicto, es una medición.

const here = dirname(fileURLToPath(import.meta.url))
const OUT = join(here, '..', '..', 'test-results', 'style-snapshot')
const ROUTES: string[] = JSON.parse(readFileSync(join(here, 'style-snapshot.routes.json'), 'utf8'))
const ENABLED = (process.env.E2E_SPEC ?? '').includes('style-snapshot')

const WIDTHS = [360, 1280] as const
const THEMES = ['light', 'dark'] as const

/** Lo que se ve de una caja: color, borde, tipo, espacio y disposición. */
const PROPS = [
  'display',
  'position',
  'top',
  'left',
  'color',
  'background-color',
  'background-image',
  'border-top-width',
  'border-right-width',
  'border-bottom-width',
  'border-left-width',
  'border-top-style',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'border-top-left-radius',
  'border-bottom-right-radius',
  'box-shadow',
  'opacity',
  'font-size',
  'font-weight',
  'font-style',
  'line-height',
  'letter-spacing',
  'text-transform',
  'text-align',
  'text-decoration-line',
  'font-variant-numeric',
  'white-space',
  'list-style-type',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'max-width',
  'flex-direction',
  'flex-wrap',
  'gap',
  'align-items',
  'justify-content',
  'grid-template-columns',
  'overflow-x',
  'clip',
  'content',
]

function fileName(route: string, width: number, theme: string): string {
  return `${
    route
      .slice(1)
      .replace(/[^\w/-]/g, '_')
      .split('/')
      .join('__') || 'home'
  }__${width}__${theme}.json`
}

test.describe('style snapshot', () => {
  test.skip(!ENABLED, 'Sólo se corre pidiéndolo por nombre (E2E_SPEC).')
  test.setTimeout(20 * 60_000)

  for (const theme of THEMES) {
    for (const width of WIDTHS) {
      test(`${theme} ${width}px`, async ({ page }) => {
        mkdirSync(OUT, { recursive: true })
        await page.setViewportSize({ width, height: 900 })
        await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme })
        await page.addInitScript(mode => {
          try {
            localStorage.setItem('cu_theme', mode)
          } catch {}
        }, theme)

        for (const route of ROUTES) {
          try {
            await page.goto(route, { waitUntil: 'load', timeout: 30_000 })
            // Pages with live rates poll forever: settle briefly, never wait for silence.
            await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => {})
          } catch {
            // Una ruta que no carga se mide igual con lo que dibujó.
          }
          await page.waitForTimeout(400)
          const elements = await page.evaluate(props => {
            const out: {
              path: string
              cls: string
              w: number
              h: number
              s: string[]
              after?: string[]
            }[] = []
            const pathOf = (el: Element): string => {
              const parts: string[] = []
              let node: Element | null = el
              while (node && node !== document.body) {
                const parent: Element | null = node.parentElement
                const tag = node.tagName.toLowerCase()
                const same = parent
                  ? Array.from(parent.children).filter(c => c.tagName === node!.tagName)
                  : []
                parts.unshift(same.length > 1 ? `${tag}:${same.indexOf(node) + 1}` : tag)
                node = parent
              }
              return parts.join('>')
            }
            for (const el of Array.from(document.body.querySelectorAll('*'))) {
              if (el.closest('script,style,noscript,svg,iframe,ins')) continue
              const box = el.getBoundingClientRect()
              const css = getComputedStyle(el)
              if (
                css.display === 'none' ||
                (box.width === 0 && box.height === 0 && css.position !== 'absolute')
              )
                continue
              const after = getComputedStyle(el, '::after')
              out.push({
                path: pathOf(el),
                cls: typeof el.className === 'string' ? el.className : '',
                w: Math.round(box.width),
                h: Math.round(box.height),
                s: props.map(p => css.getPropertyValue(p)),
                ...(after.content && after.content !== 'none'
                  ? { after: props.map(p => after.getPropertyValue(p)) }
                  : {}),
              })
            }
            return out
          }, PROPS)
          writeFileSync(
            join(OUT, fileName(route, width, theme)),
            JSON.stringify({ route, width, theme, props: PROPS, elements })
          )
        }
      })
    }
  }
})
