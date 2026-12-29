// Los perfiles del proyecto, una sola lista.
//
// Hasta el 2026-12-18 el `sameAs` de la Organization estaba escrito a mano en cinco lugares y las
// cinco copias habían divergido (seis perfiles en el layout, cuatro en el módulo, tres en la
// portada). Este test fija que todos lean `utils/organizationProfiles.ts`, y que un perfil que el
// sitio declara como propio también se pueda abrir desde el pie y desde /contacto.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  INSTAGRAM_URL,
  ORGANIZATION_SAME_AS,
  TIKTOK_URL,
  YOUTUBE_CHANNEL_URL,
} from '../../utils/organizationProfiles'

const APP = join(__dirname, '..', '..')
const read = (file: string) => readFileSync(join(APP, file), 'utf8')

/** Los cuatro archivos que emiten los cinco nodos Organization (la portada declara dos). */
const DECLARING_FILES = [
  'nuxt.config.ts',
  'layouts/default.vue',
  'pages/index.vue',
  'pages/avanzado.vue',
]

describe('los perfiles del proyecto', () => {
  it('son URLs https, sin repetir', () => {
    expect(ORGANIZATION_SAME_AS.length).toBeGreaterThanOrEqual(7)
    expect(new Set(ORGANIZATION_SAME_AS).size).toBe(ORGANIZATION_SAME_AS.length)
    for (const url of ORGANIZATION_SAME_AS) expect(url).toMatch(/^https:\/\/[a-z0-9.-]+\/\S+$/)
  })

  it('incluyen el canal de YouTube', () => {
    expect(YOUTUBE_CHANNEL_URL).toBe('https://www.youtube.com/@CambioUruguay')
    expect(ORGANIZATION_SAME_AS).toContain(YOUTUBE_CHANNEL_URL)
  })

  it('incluyen el Instagram, y el pie y /contacto lo enlazan', () => {
    expect(ORGANIZATION_SAME_AS).toContain(INSTAGRAM_URL)
    expect(read('components/Footer.vue')).toContain("href: INSTAGRAM_URL, label: 'Instagram'")
    expect(read('pages/contacto.vue')).toContain('href: INSTAGRAM_URL')
  })

  it('incluyen el TikTok, y el pie y /contacto lo enlazan', () => {
    expect(ORGANIZATION_SAME_AS).toContain(TIKTOK_URL)
    expect(read('components/Footer.vue')).toContain("href: TIKTOK_URL, label: 'TikTok'")
    expect(read('pages/contacto.vue')).toContain('href: TIKTOK_URL')
  })

  it('no se pueden editar desde quien los importa', () => {
    expect(Object.isFrozen(ORGANIZATION_SAME_AS)).toBe(true)
  })
})

describe('quién declara la Organization', () => {
  for (const file of DECLARING_FILES) {
    it(`${file} lee la lista compartida y no escribe la suya`, () => {
      const source = read(file)
      expect(source).toContain('sameAs: [...ORGANIZATION_SAME_AS]')
      expect(source).toMatch(
        /import \{[^}]*ORGANIZATION_SAME_AS[^}]*\} from '[~.]\/utils\/organizationProfiles'/
      )
      // Un perfil del proyecto escrito a mano dentro de un `sameAs` es una sexta copia.
      expect(source).not.toMatch(/sameAs: \[\s*'https:\/\/(?:twitter\.com|x\.com)\/cambio_uruguay'/)
    })
  }

  it('la portada declara dos nodos y los dos la usan', () => {
    const uses = read('pages/index.vue').match(/sameAs: \[\.\.\.ORGANIZATION_SAME_AS\]/g) ?? []
    expect(uses).toHaveLength(2)
  })
})

describe('el canal se puede abrir desde el sitio', () => {
  it('el pie lo enlaza con un nombre legible', () => {
    const footer = read('components/Footer.vue')
    expect(footer).toContain("href: YOUTUBE_CHANNEL_URL, label: 'YouTube'")
    // El nombre accesible sale de `label` o de la clave: un botón de sólo ícono sin nombre es
    // un fallo de accesibilidad que ningún otro test de esta página mira.
    expect(footer).toContain(':aria-label="socialLabel(link)"')
    expect(footer).toContain('link.label ?? t(link.labelKey!)')
  })

  it('/contacto lo lista con las demás redes', () => {
    expect(read('pages/contacto.vue')).toContain('href: YOUTUBE_CHANNEL_URL')
  })
})
