import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createVuetify } from 'vuetify'
import { DEFAULT_THEME_MODE } from '../../utils/theme'
import { DISPLAY_THRESHOLDS, VUETIFY_BLUEPRINT } from '../../utils/vuetifyBlueprint'

/**
 * EL ASPECTO DEL SITIO ES UN BLUEPRINT DE VUETIFY (`utils/vuetifyBlueprint.ts`).
 *
 * Fija tres cosas:
 *   1. que el plugin se lo pase a createVuetify y no vuelva a declarar al lado ninguna de sus partes
 *      (un `theme:` en el plugin le ganaría al blueprint y habría dos fuentes del aspecto otra vez);
 *   2. que lo que el blueprint dice llegue de verdad a la instancia (Vuetify lo mezcla por debajo de
 *      las opciones del plugin; un error de forma no falla, se ignora en silencio);
 *   3. que los cortes de pantalla de `useDisplay()` sean los de la grilla CSS.
 */
const APP = join(__dirname, '..', '..')
const read = (file: string) => readFileSync(join(APP, file), 'utf8')

describe('blueprint de Vuetify del sitio', () => {
  it('el plugin lo usa y no declara al lado nada de lo que el blueprint ya trae', () => {
    const plugin = read('plugins/vuetify.ts')
    expect(plugin).toMatch(/import \{[^}]*\bVUETIFY_BLUEPRINT \} from '~\/utils\/vuetifyBlueprint'/)
    expect(plugin).toMatch(/createVuetify\(\{[\s\S]*?\n {4}blueprint: VUETIFY_BLUEPRINT,/)
    for (const key of ['defaults', 'theme', 'display', 'icons']) {
      expect(plugin, `plugins/vuetify.ts declara \`${key}:\``).not.toMatch(
        new RegExp(`\\n {4}${key}:`)
      )
    }
  })

  it('llega entero a la instancia de Vuetify', () => {
    const vuetify = createVuetify({ ssr: true, blueprint: VUETIFY_BLUEPRINT })
    const themes = vuetify.theme.themes.value
    expect(vuetify.theme.global.name.value).toBe(DEFAULT_THEME_MODE)
    expect(themes.light.colors.danger).toBe(VUETIFY_BLUEPRINT.theme?.themes?.light?.colors?.danger)
    expect(themes.dark.colors.background).toBe('#0a0e1a')
    expect(vuetify.display.thresholds.value).toEqual(DISPLAY_THRESHOLDS)
  })

  it('los dos temas declaran los mismos colores', () => {
    const themes = VUETIFY_BLUEPRINT.theme?.themes ?? {}
    const keys = (name: string) => Object.keys(themes[name]?.colors ?? {}).sort()
    expect(keys('light').length).toBeGreaterThan(0)
    expect(keys('dark')).toEqual(keys('light'))
  })

  it('trae los íconos de marca que MDI 7 ya no dibuja', () => {
    expect(VUETIFY_BLUEPRINT.icons?.defaultSet).toBe('mdi')
    for (const alias of ['telegram', 'discord', 'medium', 'tiktok']) {
      expect(VUETIFY_BLUEPRINT.icons?.aliases?.[alias], alias).toBeTruthy()
    }
  })

  it('los cortes de useDisplay() son los de $grid-breakpoints', () => {
    const scss = read('assets/variables.scss')
    const block = scss.match(/\$grid-breakpoints:\s*\(([\s\S]*?)\)/)?.[1] ?? ''
    const fromScss = Object.fromEntries(
      [...block.matchAll(/'(\w+)':\s*(\d+)/g)].map(([, name, px]) => [name, Number(px)])
    )
    expect(fromScss).toEqual(DISPLAY_THRESHOLDS)
  })
})
