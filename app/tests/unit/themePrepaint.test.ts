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
// pintar y un estilo del plugin de Vuetify pinta las clases claras con la paleta oscura hasta que
// `useThemeMode().init()` cambia el tema de verdad.

const SCRIPT = prepaintScript('PREPAINT_THEME_SCRIPT')
const APP = join(__dirname, '..', '..')
const read = (path: string): string => readFileSync(join(APP, path), 'utf8')

function run(stored: string | null, osDark = false, storageThrows = false) {
  const attrs: Record<string, string> = {}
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
      documentElement: { setAttribute: (name: string, value: string) => (attrs[name] = value) },
    },
  })
  return attrs
}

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

  it('is small and never breaks the page', () => {
    // Inline in the <head> of EVERY page.
    expect(SCRIPT.length).toBeLessThan(400)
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
