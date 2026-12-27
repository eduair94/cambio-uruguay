import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { adDensityForPath } from '../../utils/ads'
import { externalDestination } from '../../utils/externalNavigation'
import { FAMILY_PAGE, FAMILY_SITES, showsFamilyStrip } from '../../utils/siteFamily'

const read = (path: string) => readFileSync(resolve(__dirname, '../..', path), 'utf8')

describe('Uruguay a la vista: the four sites', () => {
  // The same list, in the same order, is in the repositories of Con la tuya, Trama and Antojo.
  it('names the four in the agreed order, with clean addresses', () => {
    expect(FAMILY_PAGE).toBe('/proyectos')
    expect(FAMILY_SITES.map(site => [site.name, site.href])).toEqual([
      ['Cambio Uruguay', 'https://cambio-uruguay.com/'],
      ['Con la tuya', 'https://conlatuya.checkleaked.cc/'],
      ['Trama', 'https://tramasalud.uy/'],
      ['Antojo', 'https://antojate.uy/'],
    ])
  })

  it.each([
    '/ayuda-si-te-quedas-sin-techo-uruguay',
    '/ayuda-si-te-quedas-sin-techo-uruguay/',
    '/ayuda-si-te-quedas-sin-techo-uruguay?desde=buscar',
    '/fr/ayuda-si-te-quedas-sin-techo-uruguay',
    '/widget',
    '/en/pizarra',
  ])('leaves the strip out of %s', path => {
    expect(showsFamilyStrip(path)).toBe(false)
  })

  it.each(['/', '/fr', '/proyectos', '/alquileres-uruguay?zona=pocitos'])(
    'shows the strip on %s',
    path => {
      expect(showsFamilyStrip(path)).toBe(true)
    }
  )

  it('opens the content on a wide screen, before anything that can appear later', () => {
    const layout = read('layouts/default.vue')
    const main = layout.slice(layout.indexOf('<VMain'), layout.indexOf('</VMain>'))
    expect(main.indexOf('<SiteFamilyStrip place="top" />')).toBeGreaterThan(-1)
    expect(main.indexOf('<SiteFamilyStrip')).toBeLessThan(main.indexOf('<CookieConsent'))
  })

  // On a phone the first screen is the page's: a strip there pushed the first home of
  // /alquileres-uruguay past the limit of rentals-filter-experience.spec.ts.
  it('closes the page on a phone, and only one of the two is ever drawn', () => {
    expect(read('layouts/default.vue')).toMatch(
      /<\/VMain>\s*(?:<!--[^>]*-->\s*)?<SiteFamilyStrip place="bottom" \/>\s*<Footer \/>/
    )
    const css = read('components/SiteFamilyStrip.vue').replace(/\s+/g, ' ')
    expect(css).toContain('@media (max-width: 959.98px) { .site-family--top { display: none; } }')
    expect(css).toContain('@media (min-width: 960px) { .site-family--bottom { display: none; } }')
  })

  it('keeps the names of the sites out of the translation of /proyectos and of the banner', () => {
    const page = read('pages/proyectos.vue')
    const prose = page
      .slice(page.indexOf('id="donde-se-cruzan"'), page.indexOf('id="quien-los-hace"'))
      .replace(/<span translate="no">[^<]*<\/span>/g, '')
    for (const { name } of FAMILY_SITES) expect(prose).not.toContain(name)
    expect(read('components/ConLaTuyaBanner.vue')).toContain('label-is-name')
  })
})

describe('no exit notice between the four sites', () => {
  const current = 'https://cambio-uruguay.com/proyectos'

  it.each([
    ...FAMILY_SITES.map(site => site.href),
    'https://conlatuya.checkleaked.cc/parlamento',
    'https://tramasalud.uy/ayuda',
    'https://antojate.uy/restaurantes',
    // The addresses they had before, which redirect.
    'https://trama.cambio-uruguay.com/ayuda',
    'https://antojo.cambio-uruguay.com/',
  ])('goes straight to %s', href => {
    expect(externalDestination({ href }, current)).toBeNull()
  })

  it.each([
    'https://conlatuya.checkleaked.cc.example.com/',
    'https://checkleaked.cc/',
    'https://tramasalud.uy.example.com/',
    'https://antojate.uy.example.com/',
  ])('still announces %s', href => {
    expect(externalDestination({ href }, current)).not.toBeNull()
  })
})

describe('/proyectos', () => {
  const page = read('pages/proyectos.vue')

  it('carries no ads, in any language', () => {
    expect(adDensityForPath('/proyectos')).toBe('none')
    expect(adDensityForPath('/pt/proyectos')).toBe('none')
  })

  it.each([
    'https://conlatuya.checkleaked.cc/parlamento',
    'https://conlatuya.checkleaked.cc/investigaciones/suicidios-recursos',
    'https://tramasalud.uy/noticias',
    'https://tramasalud.uy/datos',
    'https://tramasalud.uy/ayuda',
    'https://tramasalud.uy/psiquiatras',
    '/cambiar-de-mutualista-uruguay',
    '/precios-de-supermercado-uruguay',
    '/descuentos-con-tarjeta-uruguay/rubro/restaurantes',
  ])('links to %s, where the sites cross', href => {
    expect(page).toContain(href)
  })

  it('puts where to get help in the same item as the investigation on suicide', () => {
    const items = page.match(/<li[\s>][\s\S]*?<\/li>/g) ?? []
    const item = items.find(text => text.includes('/investigaciones/suicidios-recursos'))
    expect(item).toContain('https://tramasalud.uy/ayuda')
  })
})
