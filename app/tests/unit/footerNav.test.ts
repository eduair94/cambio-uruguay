import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  FOOTER_MAX_PER_SECTION,
  footerCount,
  footerSections,
  sitemapSectionAnchor,
} from '../../utils/footerNav'
import { NAV_SECTIONS } from '../../utils/siteNav'

/**
 * EL PIE LISTA POCAS PÁGINAS POR SECCIÓN, NO EL MAPA DEL SITIO (2026-12-01).
 *
 * Imprimía las 279 entradas de NAV_SECTIONS: 5.578 px de pie a 1.249 px de ancho, y 8
 * navegaciones desde el pie en 28 días contra 925 desde el contenido. Ahora cada sección muestra
 * hasta footerCount(id) páginas elegidas (utils/sectionPicks.ts) y un enlace a su parte de /mapa-del-sitio, que es
 * la que lista todo. Este test fija las dos mitades: que lo elegido exista y que el resto tenga
 * adónde ir.
 */
const APP = join(__dirname, '..', '..')
const read = (path: string): string => readFileSync(join(APP, path), 'utf8')

describe('footerNav', () => {
  const sections = footerSections(NAV_SECTIONS)

  it('ninguna sección pasa del tope, y ninguna queda vacía', () => {
    expect(sections).toHaveLength(NAV_SECTIONS.length)
    for (const s of sections) {
      expect(s.entries.length, s.id).toBeGreaterThan(0)
      expect(s.entries.length, s.id).toBeLessThanOrEqual(footerCount(s.id))
      expect(s.hidden, s.id).toBe(s.total - s.entries.length)
    }
  })

  it('«Ver las N» sólo donde falta algo, y nunca al lado de «Mapa del sitio»', () => {
    const byId = Object.fromEntries(sections.map(s => [s.id, s]))
    expect(byId.learn!.seeAll).toBe(byId.learn!.hidden > 0)
    expect(byId.housing!.seeAll).toBe(true)
    expect(byId.site!.entries.some(e => e.to === '/mapa-del-sitio')).toBe(true)
    expect(byId.site!.seeAll).toBe(false)
  })

  it('el pie entero queda en un número que se puede recorrer', () => {
    const shown = sections.reduce((n, s) => n + s.entries.length, 0)
    expect(shown).toBeLessThanOrEqual(NAV_SECTIONS.length * FOOTER_MAX_PER_SECTION + 2)
    expect(shown).toBeLessThan(80)
  })

  it('una sección sin elegidas muestra sus páginas de más prioridad, no la lista entera', () => {
    const [only] = footerSections([
      {
        id: 'nueva',
        titleKey: 'x',
        blurbKey: 'x',
        icon: 'mdi-x',
        cluster: 'more',
        entries: Array.from({ length: 10 }, (_, i) => ({
          to: `/p${i}`,
          labelKey: `p${i}`,
          icon: 'mdi-x',
          priority: i / 10,
        })),
      },
    ])
    expect(only!.entries.map(e => e.to)).toEqual(['/p9', '/p8', '/p7', '/p6'])
    expect(only!.hidden).toBe(6)
  })

  it('el mapa del sitio tiene el ancla a la que apunta «Ver las N páginas»', () => {
    const page = read('pages/mapa-del-sitio.vue')
    expect(page).toContain(':id="sitemapSectionAnchor(section.id)"')
    expect(sitemapSectionAnchor('housing')).toBe('seccion-housing')
    const footer = read('components/Footer.vue')
    expect(footer).toContain('#${sitemapSectionAnchor(id)}')
  })
})
