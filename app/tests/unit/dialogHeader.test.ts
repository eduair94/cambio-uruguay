import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * El encabezado de un popup NUNCA tiene el mismo fondo que el cuerpo. Regla del dueño (2026-12-03),
 * dicha al ver el popup de alertas: el título se leía como un renglón más. Todo archivo que abre un
 * diálogo, un cajón o una hoja usa `<DialogHeader>` (components/DialogHeader.vue) o, si arma su
 * propio encabezado, la clase `cu-dialog-tone` (assets/css/dialogs.css).
 *
 * `KEEP` son los que no tienen un encabezado que separar.
 */
const APP = join(__dirname, '..', '..')
const KEEP: Readonly<Record<string, string>> = Object.freeze({
  'components/AssistantChat.vue':
    'El chat a pantalla completa es un escenario con su propia barra.',
  'components/CookieConsent.vue': 'Aviso sin cruz: su título es la primera línea del texto.',
  'components/SearchPalette.vue': 'El campo de búsqueda es el encabezado.',
  'components/directory/PhotoViewer.vue': 'Visor de fotos: barra oscura sobre la foto.',
  'components/media/PhotoViewer.vue': 'Visor de fotos: barra oscura sobre la foto.',
  'components/listing/PresentationButton.vue': 'Reproductor de video a pantalla completa.',
  'layouts/default.vue': 'El cajón de navegación del sitio, no un popup.',
})

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(full)
    return entry.name.endsWith('.vue') ? [full] : []
  })
}
const opening = ['components', 'pages', 'layouts']
  .flatMap(dir => vueFiles(join(APP, dir)))
  .map(file => ({
    name: relative(APP, file).replace(/\\/g, '/'),
    text: readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, ''),
  }))
  .filter(({ text }) => /<VDialog\b|<VBottomSheet\b|\? VDialog :|<VNavigationDrawer\b/.test(text))

describe('encabezado de los popups', () => {
  it('encuentra los archivos que abren uno', () => {
    expect(opening.length).toBeGreaterThan(25)
  })

  it('cada uno separa el encabezado del cuerpo, o dice por qué no tiene', () => {
    const missing = opening
      .filter(({ name, text }) => !KEEP[name] && !/<DialogHeader\b|cu-dialog-tone/.test(text))
      .map(({ name }) => name)
    expect(missing).toEqual([])
  })

  it('KEEP no guarda archivos que ya no abren nada', () => {
    const names = new Set(opening.map(({ name }) => name))
    expect(Object.keys(KEEP).filter(name => !names.has(name))).toEqual([])
  })

  it('el título no dibuja un recuadro de foco: la regla va fuera de la capa, como la que tapa', () => {
    const css = readFileSync(join(APP, 'assets/css/dialogs.css'), 'utf8')
    expect(css.slice(0, css.indexOf('@layer'))).toContain('.cu-dialog-tone h2:focus-visible {')
  })

  it('el cuerpo contiene a sus elementos absolutos: si no, el título se va de la pantalla al bajar', () => {
    const css = readFileSync(join(APP, 'assets/css/dialogs.css'), 'utf8')
    expect(css).toMatch(
      /\.v-card:has\(> \.cu-dialog-header\) > \.v-card-text \{[^}]*position: relative;/
    )
  })

  it('ningún popup le vuelve a dibujar el recuadro a su título', () => {
    const ring = /h2[^{},]*:focus[^{}]*\{[^}]*outline:(?!\s*none)/
    expect(opening.filter(({ text }) => ring.test(text)).map(({ name }) => name)).toEqual([])
  })

  it('el tono existe en los dos temas y sale del azul de acción', () => {
    const css = readFileSync(join(APP, 'assets/css/dialogs.css'), 'utf8')
    for (const theme of ['light', 'dark'])
      expect(css).toMatch(
        new RegExp(
          `\\.v-theme--${theme} \\{\\s*--cu-dialog-tone: color-mix\\([^;]*--v-theme-primary`
        )
      )
  })
})
