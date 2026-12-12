import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { VUETIFY_BLUEPRINT } from '../../utils/vuetifyBlueprint'

/**
 * LA PALETA DE DESIGN.md ES LA DEL CÓDIGO.
 *
 * `impeccable doctor` («design-md-color-drift») busca cada color del frontmatter de DESIGN.md en
 * los archivos CSS que DESIGN.md nombra, y la paleta no vive ahí: el tema está en
 * `utils/vuetifyBlueprint.ts`, casi todo con nombres Material (`colors.blue.darken2` es
 * `#1976d2`), el mapa en sus componentes y los tres tonos de opinión en `utils/charruadevs.ts`.
 * Así el doctor marcaba «drift» con la paleta en orden, y un aviso que siempre está no avisa nada.
 *
 * Este test es el chequeo real: cada color declarado tiene que estar donde DESIGN.md dice que vive.
 * El doctor lee la copia de `.impeccable/design.json` (DESIGN.md la nombra en «Colors»), y acá se
 * exige que esa copia sea idéntica al frontmatter, para que el silencio del doctor no sea gratis.
 */
const APP = join(__dirname, '..', '..')
const ROOT = join(APP, '..')
const read = (file: string) => readFileSync(join(APP, file), 'utf8').toLowerCase()
const design = readFileSync(join(ROOT, 'DESIGN.md'), 'utf8').replace(/\r\n/g, '\n')
const sidecar = JSON.parse(readFileSync(join(ROOT, '.impeccable', 'design.json'), 'utf8')) as {
  extensions: { colorMeta: Record<string, { canonical: string }> }
}

function frontmatterColors(md: string): Record<string, string> {
  const front = md.split('\n---\n')[0]
  const block = front.split('\ncolors:\n')[1]?.split(/\n(?=\S)/)[0] ?? ''
  const out: Record<string, string> = {}
  for (const line of block.split('\n')) {
    const m = line.match(/^\s+([\w-]+):\s*"(#[\da-f]{6})"/i)
    if (m) out[m[1]] = m[2].toLowerCase()
  }
  return out
}

function themeHexes(): Set<string> {
  const found = new Set<string>()
  const walk = (value: unknown) => {
    if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) found.add(value.toLowerCase())
    else if (value && typeof value === 'object') Object.values(value).forEach(walk)
  }
  walk(VUETIFY_BLUEPRINT.theme?.themes)
  return found
}

const COLORS = frontmatterColors(design)
const THEME = themeHexes()
const THEME_CSS = ['assets/css/critical.css', 'assets/css/tokens.css'].map(read).join('\n')

/** Where each non-theme colour lives, per DESIGN.md («Map Data», «Sentiment», «Ink Black»). */
function homesOf(key: string): string[] | null {
  if (key.startsWith('map-shade-') || key === 'map-no-data')
    return ['components/rentals/zones/Explorer.vue', 'utils/rentalAnalysisMap.ts']
  if (key === 'map-ink') return ['components/rentals/zones/Map.client.vue']
  if (key.startsWith('sentiment-')) return ['utils/charruadevs.ts']
  return null
}

describe('paleta de DESIGN.md', () => {
  it('el frontmatter declara la paleta', () => {
    expect(Object.keys(COLORS).length).toBeGreaterThan(20)
  })

  it('cada color está en el archivo del código donde vive', () => {
    const missing: string[] = []
    for (const [key, hex] of Object.entries(COLORS)) {
      const homes = homesOf(key)
      if (homes) {
        for (const file of homes)
          if (!read(file).includes(hex)) missing.push(`${key} ${hex} en ${file}`)
      } else if (key === 'ink-black') {
        // «never solid»: sólo vive como tinta del tema claro con opacidad.
        if (!/rgba\(0,\s*0,\s*0,\s*0?\.\d+\)/.test(THEME_CSS))
          missing.push('ink-black con opacidad')
      } else if (!THEME.has(hex) && !THEME_CSS.includes(hex)) {
        missing.push(`${key} ${hex} en el tema (vuetifyBlueprint.ts) o en critical/tokens.css`)
      }
    }
    expect(missing).toEqual([])
  })

  it('la copia de .impeccable/design.json es igual al frontmatter', () => {
    const copy = Object.fromEntries(
      Object.entries(sidecar.extensions.colorMeta).map(([k, v]) => [k, v.canonical.toLowerCase()])
    )
    expect(copy).toEqual(COLORS)
  })

  it('DESIGN.md nombra la copia, que es lo que lee impeccable doctor', () => {
    const colors = design.split('\n## Colors\n')[1]?.split('\n### ')[0] ?? ''
    expect(colors).toContain('`.impeccable/design.json`')
  })
})
