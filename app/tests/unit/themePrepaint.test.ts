import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { createVuetify } from 'vuetify'
import { THEME_PENDING_ATTR, THEME_STORAGE_KEY, darkPrepaintCss } from '../../utils/theme'
import { VUETIFY_BLUEPRINT } from '../../utils/vuetifyBlueprint'
import { prepaintScript } from './helpers/prepaintScript'

// El borde guarda UN HTML por URL, claro, y Vuetify pasa a oscuro recién después de hidratar: quien
// eligió el tema oscuro veía la página entera destellar en blanco en cada carga (reporte del dueño,
// 2026-12-05). Un script del <head> marca <html data-theme="dark" data-theme-pending> antes de
// pintar y cambia cada clase `v-theme--light` que inserta el parser por `v-theme--dark` (así valen
// también las reglas del sitio atadas a la clase, como el fondo de la barra), hasta que
// `useThemeMode().init()` cambia el tema de verdad.

const SCRIPT = prepaintScript('PREPAINT_THEME_SCRIPT')
const APP = join(__dirname, '..', '..')
const read = (path: string): string => readFileSync(join(APP, path), 'utf8')

/** A fake element: just a class list. */
function element(...classes: string[]) {
  const set = new Set(classes)
  return {
    set,
    classList: {
      replace: (from: string, to: string) => set.delete(from) && (set.add(to), true),
    },
  }
}

/**
 * Runs the script against a fake document. `parse(...)` inserts elements and fires the
 * MutationObserver callback, the way the HTML parser does before the next paint.
 */
function page(stored: string | null, osDark = false, storageThrows = false) {
  const attrs: Record<string, string> = {}
  const elements: Array<ReturnType<typeof element>> = []
  let callback: (() => void) | undefined
  let observing = false
  runInNewContext(SCRIPT, {
    window: {
      localStorage: {
        getItem: (key: string) => {
          if (storageThrows) throw new Error('SecurityError')
          return key === THEME_STORAGE_KEY ? stored : null
        },
      },
      matchMedia: (query: string) => ({
        matches: query === '(prefers-color-scheme: dark)' && osDark,
      }),
    },
    document: {
      documentElement: {
        setAttribute: (name: string, value: string) => (attrs[name] = value),
        hasAttribute: (name: string) => name in attrs,
      },
      // A live collection, like the real one.
      getElementsByClassName: (name: string) =>
        new Proxy([], {
          get: (_, key) =>
            Reflect.get(
              elements.filter(e => e.set.has(name)),
              key
            ),
          has: (_, key) =>
            Reflect.has(
              elements.filter(e => e.set.has(name)),
              key
            ),
        }),
    },
    MutationObserver: class {
      constructor(cb: () => void) {
        callback = cb
      }
      observe() {
        observing = true
      }
      disconnect() {
        observing = false
      }
    },
  })
  return {
    attrs,
    get observing() {
      return observing
    },
    parse(...inserted: Array<ReturnType<typeof element>>) {
      elements.push(...inserted)
      if (observing) callback?.()
    },
    clearMark() {
      Reflect.deleteProperty(attrs, THEME_PENDING_ATTR)
      if (observing) callback?.()
    },
  }
}

const run = (stored: string | null, osDark = false, storageThrows = false) =>
  page(stored, osDark, storageThrows).attrs

describe('PREPAINT_THEME_SCRIPT', () => {
  it('marks a saved dark preference before the first paint', () => {
    expect(run('dark')).toEqual({ 'data-theme': 'dark', [THEME_PENDING_ATTR]: '' })
  })

  it('follows the OS only on an explicit `system` preference', () => {
    expect(run('system', true)).toEqual({ 'data-theme': 'dark', [THEME_PENDING_ATTR]: '' })
    expect(run('system', false)).toEqual({})
    // First visits stay light even on a dark OS (utils/theme.ts, DEFAULT_THEME_MODE).
    expect(run(null, true)).toEqual({})
  })

  it('leaves the light page alone for light, junk or blocked storage', () => {
    expect(run('light', true)).toEqual({})
    expect(run('oscuro', true)).toEqual({})
    expect(run('dark', true, true)).toEqual({})
  })

  it('swaps the light classes the parser inserts until init() removes the mark', () => {
    const p = page('dark')
    expect(p.observing).toBe(true)
    const app = element('v-application', 'v-theme--light')
    const bar = element('v-app-bar', 'v-theme--light')
    const plain = element('cu-footer')
    const forcedDark = element('v-toolbar', 'v-theme--dark')
    p.parse(app, bar, plain, forcedDark)
    expect([...app.set]).toEqual(['v-application', 'v-theme--dark'])
    expect([...bar.set]).toEqual(['v-app-bar', 'v-theme--dark'])
    expect([...plain.set]).toEqual(['cu-footer'])
    expect([...forcedDark.set]).toEqual(['v-toolbar', 'v-theme--dark'])
    // useThemeMode().init() removes the mark: Vuetify owns the classes from then on.
    p.clearMark()
    expect(p.observing).toBe(false)
    const later = element('v-card', 'v-theme--light')
    p.parse(later)
    expect([...later.set]).toEqual(['v-card', 'v-theme--light'])
  })

  it('does not observe anything on a light page', () => {
    expect(page('light').observing).toBe(false)
    expect(page(null, true).observing).toBe(false)
  })

  it('is small and never breaks the page', () => {
    // Inline in the <head> of EVERY page.
    expect(SCRIPT.length).toBeLessThan(700)
    expect(() => runInNewContext(SCRIPT, {})).not.toThrow()
    expect(() => runInNewContext(SCRIPT, { window: {} })).not.toThrow()
  })

  it('travels in the <head> before the other pre-paint scripts', () => {
    const config = read('nuxt.config.ts')
    const theme = config.indexOf("{ innerHTML: PREPAINT_THEME_SCRIPT, tagPosition: 'head' }")
    expect(theme).toBeGreaterThan(0)
    expect(theme).toBeLessThan(config.indexOf('{ innerHTML: PREPAINT_CONSENT_SCRIPT'))
  })
})

describe('darkPrepaintCss', () => {
  const styles = createVuetify({ blueprint: VUETIFY_BLUEPRINT }).theme.styles.value
  const css = darkPrepaintCss(styles)

  it("aims Vuetify's own dark palette at the light classes and :root while the mark is on", () => {
    const root = `html[${THEME_PENDING_ATTR}]`
    expect(css.startsWith(`${root},${root} .v-theme--light{`)).toBe(true)
    expect(css).toContain('color-scheme: dark')
    // The site's dark canvas (utils/vuetifyBlueprint.ts), not the light one.
    expect(css).toMatch(/--v-theme-background:\s*10,14,26/)
    expect(css).not.toMatch(/--v-theme-background:\s*246,247,249/)
    expect(css.match(/[{}]/g)).toEqual(['{', '}'])
  })

  it('is empty, not broken, when Vuetify stops generating a dark block', () => {
    expect(darkPrepaintCss('.v-theme--light{--v-theme-background:1,2,3}')).toBe('')
  })

  it('is added to the SSR head by the Vuetify plugin', () => {
    const plugin = read('plugins/vuetify.ts')
    expect(plugin).toContain('darkPrepaintCss(vuetify.theme.styles.value)')
    expect(plugin).toMatch(/if \(import\.meta\.server\)\s+useHead\(/)
  })

  it('critical.css paints the body dark under the same mark', () => {
    expect(read('assets/css/critical.css')).toContain("html[data-theme='dark'] body")
  })
})
