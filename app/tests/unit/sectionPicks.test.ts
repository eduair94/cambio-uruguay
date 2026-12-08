import { describe, expect, it } from 'vitest'
import {
  MENU_MORE,
  MENU_PICKS,
  SECTION_PICKS,
  menuSections,
  sectionOfPath,
  withCurrentEntry,
} from '../../utils/sectionPicks'
import { NAV_CLUSTERS, NAV_SECTIONS } from '../../utils/siteNav'

/**
 * EL MENÚ «MÁS» MUESTRA TEMAS, NO EL MAPA DEL SITIO (2026-12-08).
 *
 * Imprimía las 283 entradas no primarias de NAV_SECTIONS en un panel de 4.621 px dentro de una
 * caja de 792. Ahora hay 17 temas en 3 grupos, y cada uno muestra sus páginas clave, unas pocas
 * más y un enlace a su parte de /mapa-del-sitio. Este test fija lo que lo hace funcionar: que las
 * elegidas existan donde se las eligió, que ningún tema vuelva a ser un cajón de sastre y que el
 * panel nunca muestre más de lo que entra.
 */
describe('sectionPicks', () => {
  it('cada página elegida existe, en el tema donde se la eligió', () => {
    for (const [id, picks] of Object.entries(SECTION_PICKS)) {
      const section = NAV_SECTIONS.find(s => s.id === id)
      expect(section, `tema ${id}`).toBeDefined()
      const paths = new Set(section!.entries.map(e => e.to))
      for (const path of picks) expect(paths.has(path), `${id}: ${path}`).toBe(true)
      expect(new Set(picks).size, `${id} repite una página`).toBe(picks.length)
    }
  })

  it('todo tema tiene elegidas, grupo, ícono y descripción', () => {
    const clusters = new Set(NAV_CLUSTERS.map(c => c.id))
    for (const section of NAV_SECTIONS) {
      expect(SECTION_PICKS[section.id], section.id).toBeDefined()
      expect(clusters.has(section.cluster), section.id).toBe(true)
      expect(section.icon, section.id).toMatch(/^mdi-/)
      expect(section.blurbKey, section.id).toBe(`nav.sectionBlurb.${section.id}`)
    }
  })

  it('los temas van en el orden de sus grupos, sin intercalarse', () => {
    const order = NAV_CLUSTERS.map(c => c.id)
    const seen = NAV_SECTIONS.map(s => order.indexOf(s.cluster))
    expect(seen).toEqual([...seen].sort((a, b) => a - b))
  })

  it('ningún tema vuelve a ser un cajón de sastre', () => {
    // «Vivienda, consumo y protección» llegó a 96 páginas. 40 es aire para crecer sin volver a eso.
    for (const section of NAV_SECTIONS) {
      expect(section.entries.length, section.id).toBeLessThanOrEqual(40)
    }
  })

  it('el panel muestra a lo sumo 6 clave + 8 más por tema, nunca una página de la barra', () => {
    for (const menu of menuSections(NAV_SECTIONS)) {
      const id = menu.section.id
      expect(menu.picks.length, id).toBeGreaterThan(0)
      expect(menu.picks.length, id).toBeLessThanOrEqual(MENU_PICKS)
      expect(menu.more.length, id).toBeLessThanOrEqual(MENU_MORE)
      for (const entry of [...menu.picks, ...menu.more]) {
        expect(entry.primary, `${id}: ${entry.to}`).toBeFalsy()
        expect(entry.to, `${id}: enlace externo`).toBeTruthy()
      }
      const shown = new Set([...menu.picks, ...menu.more].map(e => e.to))
      expect(shown.size, `${id} repite`).toBe(menu.picks.length + menu.more.length)
      expect(menu.hidden, id).toBeGreaterThanOrEqual(0)
    }
  })

  it('las 6 clave del panel son las elegidas, en su orden', () => {
    const housing = menuSections(NAV_SECTIONS).find(m => m.section.id === 'housing')!
    expect(housing.picks.map(e => e.to)).toEqual(SECTION_PICKS.housing!.slice(0, MENU_PICKS))
    // Cotización y mercado: las elegidas que están en la barra (Dólar hoy, Histórico…) se saltean.
    const market = menuSections(NAV_SECTIONS).find(m => m.section.id === 'market')!
    expect(market.picks.map(e => e.to)).toEqual([
      '/pizarra',
      '/ultimos-cambios',
      '/dolar-blue-hoy',
      '/cotizaciones-de-la-region',
      '/por-que-sube-el-dolar',
      '/cotizacion-del-bcu',
    ])
  })

  it('la página actual aparece en su tema aunque no sea de las elegidas', () => {
    const housing = menuSections(NAV_SECTIONS).find(m => m.section.id === 'housing')!
    const shown = new Set([...housing.picks, ...housing.more].map(e => e.to))
    const unlisted = housing.section.entries.find(e => e.to && !e.primary && !shown.has(e.to))!
    const withIt = withCurrentEntry(housing, unlisted.to)
    expect(withIt.more.at(-1)).toBe(unlisted)
    expect(withIt.hidden).toBe(housing.hidden - 1)
    // Ya visible, ajena al tema o sin página actual: el tema no cambia.
    expect(withCurrentEntry(housing, housing.picks[0]!.to)).toBe(housing)
    expect(withCurrentEntry(housing, '/dolar-hoy')).toBe(housing)
    expect(withCurrentEntry(housing, null)).toBe(housing)
  })

  describe('sectionOfPath', () => {
    it('la página exacta gana, y su tema', () => {
      expect(sectionOfPath(NAV_SECTIONS, '/alquileres-uruguay')).toEqual({
        sectionId: 'housing',
        to: '/alquileres-uruguay',
        kind: 'page',
      })
    })

    it('una ficha hija se queda con el hub más largo', () => {
      expect(sectionOfPath(NAV_SECTIONS, '/autos-usados-uruguay/toyota-hilux-2018')).toMatchObject({
        sectionId: 'cars',
        to: '/autos-usados-uruguay',
        kind: 'true',
      })
      expect(sectionOfPath(NAV_SECTIONS, '/motos-usadas-uruguay/mercado')).toMatchObject({
        to: '/motos-usadas-uruguay/mercado',
        kind: 'page',
      })
    })

    it('la portada sólo se reclama a sí misma, y un prefijo corta en el segmento', () => {
      expect(sectionOfPath(NAV_SECTIONS, '/')?.to).toBe('/')
      expect(sectionOfPath(NAV_SECTIONS, '/no-existe')).toBeNull()
      expect(sectionOfPath(NAV_SECTIONS, '/comparar-portales-de-alquiler-uruguay')?.sectionId).toBe(
        'housing'
      )
    })

    it('compara contra la ruta localizada', () => {
      const localize = (to: string) => (to === '/' ? '/en' : `/en${to}`)
      expect(sectionOfPath(NAV_SECTIONS, '/en/factura-de-ute-uruguay', localize)?.sectionId).toBe(
        'claims'
      )
    })
  })
})
