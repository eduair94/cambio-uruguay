import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { createDeadEndReporter } from '../../utils/searchDeadEnds'
import {
  DIRECTORY_Q_MAX,
  directorySearch,
  directorySearchLinks,
} from '../../utils/searchDirectories'
import { buildSearchIndex } from '../../utils/searchIndex'
import { scoreDocs } from '../../utils/siteNav'

const ctx = { locale: 'es', t: (key: string) => key }
const read = (path: string) => readFileSync(resolve(__dirname, '../..', path), 'utf8')

const tos = (q: string, fromPath?: string) => directorySearchLinks(q, fromPath).map(l => l.to)

describe('directorySearchLinks', () => {
  it('hands a car model to the used-car directory with the query encoded', () => {
    const links = directorySearchLinks('hyundai creta')
    expect(links.map(l => l.to)).toContain('/autos-usados-uruguay?q=hyundai%20creta')
    expect(links[0]).toMatchObject({ id: 'autos', kind: 'query', q: 'hyundai creta' })
  })

  it('picks only the directory the query names, not the whole list', () => {
    expect(tos('hyundai creta')).toEqual(['/autos-usados-uruguay?q=hyundai%20creta'])
    expect(tos('Subaru Impreza')).toEqual(['/autos-usados-uruguay?q=Subaru%20Impreza'])
    expect(tos('alquiler monoambiente')).toEqual([
      '/alquileres-uruguay?type=apartamento&bedrooms=0',
    ])
    expect(tos('heladera no frost')).toEqual([
      '/equipar-casa-uruguay/productos?q=heladera%20no%20frost',
    ])
  })

  it('knows the models that have adverts, not only the famous ones', () => {
    // GA4 2026-12-18..31: «groove» dead-ended in three searches with 13 adverts published.
    for (const q of ['groove', 'Corsa diesel', 'Kicks', 'tiguan', 'celta', 'hb20s', 't-cross'])
      expect(directorySearchLinks(q)[0], q).toMatchObject({ id: 'autos' })
    expect(tos('ford fiesta')).toEqual(['/autos-usados-uruguay?q=ford%20fiesta'])
    expect(tos('Vestido de fiesta')).toEqual([])
    expect(directorySearchLinks('correa de fiesta 2010')[0]).toMatchObject({ id: 'autos' })
  })

  it('a model that is also a town or an instrument needs a word that says car', () => {
    for (const q of ['parati', 'vw parati', 'parati 2009', 'auto celta', 'Nissan Kicks'])
      expect(directorySearchLinks(q)[0], q).toMatchObject({ id: 'autos' })
    for (const q of ['pasajes a parati', 'clases de saxo', 'celta de vigo', 'apache spark'])
      expect(tos(q), q).toEqual([])
  })

  it('writes a model with the hyphen its adverts have', () => {
    // Live, 2027-01-01: «tcross» found 5 adverts, «t-cross» 60.
    for (const [typed, written] of [
      ['tcross', 't-cross'],
      ['x trail 2018', 'x-trail'],
      ['Mazda CX5', 'CX-5'],
      ['hrv', 'hr-v'],
    ] as const)
      expect(decodeURIComponent(tos(typed)[0] ?? ''), typed).toContain(written)
  })

  it('reads a graphics card told by its number and its memory', () => {
    expect(tos('3060 12gb')).toEqual(['/computadoras-usadas-uruguay?q=3060%2012gb'])
    expect(tos('3060')).toEqual([])
    expect(tos('plan 5060 30 gb')).toEqual([])
  })

  it('sends food to the supermarket prices, by category', () => {
    // Clarity 2026-12-23: from a supermarket page, a reader searched «Asado» among the site's pages
    // and left. The official catalogue has no article called asado, so the link is the category.
    expect(directorySearchLinks('Asado')[0]).toMatchObject({
      id: 'super',
      kind: 'brand',
      to: '/precios-de-supermercado-uruguay?rubro=carnes',
      brandLabel: 'Carnes y fiambres',
    })
    expect(tos('leche')).toEqual(['/precios-de-supermercado-uruguay?rubro=lacteos'])
    // Shelf words that mean something else, and things for the house, stay out.
    expect(tos('vacuna covid')).toEqual([])
    expect(tos('cafetera')).toEqual(['/equipar-casa-uruguay/productos?q=cafetera'])
  })

  it('offers them where a page search finds nothing', () => {
    expect(read('components/site-pages/Directory.vue')).toMatch(
      /<SearchDirectoryLinks v-if="state\.q" :q="state\.q"/
    )
  })

  it('sends a phone model to /celulares-uruguay filtered by the brand it really has', () => {
    const links = directorySearchLinks('iphone 13')
    expect(links[0]).toMatchObject({
      id: 'celulares',
      kind: 'brand',
      to: '/celulares-uruguay?marca=apple',
      brandLabel: 'Apple',
    })
    expect(links.map(l => l.to)).not.toContain('/autos-usados-uruguay?q=iphone%2013')
    expect(tos('galaxy a15')).toEqual(['/celulares-uruguay?marca=samsung'])
    expect(tos('celular barato')).toEqual(['/celulares-uruguay'])
    // The label the catalogue publishes, not the logo's capitals.
    expect(directorySearchLinks('oppo a79')[0]!.brandLabel).toBe('Oppo')
  })

  it('reads "moto g" as a Motorola phone, and "moto" alone as a motorbike', () => {
    expect(tos('moto g54')).toEqual(['/celulares-uruguay?marca=motorola'])
    expect(tos('moto 110')).toEqual(['/motos-usadas-uruguay'])
  })

  it('sends a motorbike brand to /motos-usadas-uruguay by its catalogue slug', () => {
    expect(tos('zanella sapucai')).toEqual(['/motos-usadas-uruguay?marca=zanella'])
    expect(tos('royal enfield')).toEqual(['/motos-usadas-uruguay?marca=royal-enfield'])
    expect(directorySearchLinks('royal enfield')[0]!.brandLabel).toBe('Royal Enfield')
    expect(directorySearchLinks('ktm duke')[0]!.brandLabel).toBe('KTM')
  })

  it('orders a brand that makes both cars and motorbikes by the rest of the query', () => {
    expect(tos('honda civic')).toEqual([
      '/autos-usados-uruguay?q=honda%20civic',
      '/motos-usadas-uruguay?marca=honda',
    ])
    expect(tos('honda moto')).toEqual([
      // The word for the kind of thing rules out the other half of the brand.
      '/motos-usadas-uruguay?marca=honda',
    ])
    // The model decides too: the Wave is the bike half of Honda.
    expect(tos('honda wave')[0]).toBe('/motos-usadas-uruguay?marca=honda')
  })

  it('weighs the word for the kind of thing above a brand several directories share', () => {
    expect(tos('samsung heladera')).toEqual([
      '/equipar-casa-uruguay/productos?q=samsung%20heladera',
    ])
    expect(tos('celular usado')).toEqual(['/celulares-uruguay'])
  })

  it('does not read a year, a size or a plain word as a car, a bike or a phone', () => {
    // "2008" is a Peugeot only next to Peugeot; "mini" a car only next to a car word.
    expect(directorySearch('crisis 2008')).toEqual({ basis: 'none', links: [] })
    expect(tos('dolar 2008')).toEqual([])
    expect(tos('peugeot 2008')).toEqual(['/autos-usados-uruguay?q=peugeot%202008'])
    expect(tos('mini heladera')).toEqual(['/equipar-casa-uruguay/productos?q=mini%20heladera'])
    expect(tos('mini cooper')).toEqual(['/autos-usados-uruguay?q=mini%20cooper'])
    expect(tos('honor y gloria')).toEqual([])
    expect(tos('honor 90')).toEqual(['/celulares-uruguay?marca=honor'])
    expect(tos('winner')).toEqual([])
    expect(tos('moto winner')).toEqual(['/motos-usadas-uruguay?marca=winner'])
  })

  it('turns the words that name a filter into that filter', () => {
    expect(tos('minipc')).toEqual(['/computadoras-usadas-uruguay?tipo=mini-pc'])
    expect(tos('mini pc')).toEqual(['/computadoras-usadas-uruguay?tipo=mini-pc'])
    expect(tos('notebook lenovo i5')).toEqual([
      '/computadoras-usadas-uruguay?tipo=notebook&marcaEquipo=Lenovo&q=i5',
    ])
    expect(tos('auto automático en Paysandú')).toEqual([
      '/autos-usados-uruguay?transmission=automatica&department=Paysand%C3%BA',
    ])
    expect(tos('casas para alquilar 2 o 3 dormitorios')).toEqual([
      '/alquileres-uruguay?type=casa&bedrooms=2',
    ])
    expect(tos('casa en venta en Pocitos')).toEqual([
      '/venta-viviendas-uruguay?type=casa&q=Pocitos',
    ])
    expect(tos('cochera')).toEqual(['/alquileres-uruguay?type=garaje'])
    expect(tos('moto eléctrica')).toEqual(['/motos-usadas-uruguay?combustible=electrica'])
    expect(tos('tractor cortacésped husqvarna')).toEqual([
      '/cortadoras-de-cesped-uruguay?tipo=tractor&q=husqvarna',
    ])
    expect(tos('costo mensual de suzuki grand vitara')[0]).toBe(
      '/autos-usados-uruguay?q=suzuki%20grand%20vitara'
    )
  })

  it('reads a year as the year of the car, except in the Peugeot that is called 2008', () => {
    expect(tos('hyundai creta 2018')).toEqual([
      '/autos-usados-uruguay?yearMin=2018&yearMax=2018&q=hyundai%20creta',
    ])
    expect(tos('peugeot 2008')).toEqual(['/autos-usados-uruguay?q=peugeot%202008'])
  })

  it('cuts by letter and not by byte when an emoji comes before a filter', () => {
    expect(tos('auto 😀😀 vitara diesel')).toEqual([
      `/autos-usados-uruguay?fuel=diesel&q=${encodeURIComponent('vitara')}`,
    ])
  })

  it('takes a department only when it is not the name of a street or of another place', () => {
    const q = (text: string) => decodeURIComponent(tos(text)[0]!.split('?')[1]!)
    expect(q('alquiler colonia nicolich')).toBe('q=colonia nicolich')
    expect(q('alquiler san jose de carrasco')).toBe('q=san jose de carrasco')
    expect(q('alquiler bulevar artigas')).toBe('q=bulevar artigas')
    expect(q('casa en venta las flores')).toBe('type=casa&q=las flores')
    expect(q('terreno la paloma rocha')).toBe('departamento=Rocha&q=la paloma')
    expect(q('alquiler en san josé')).toBe('department=San José')
    expect(q('apartamento montevideo pocitos')).toBe(
      'type=apartamento&department=Montevideo&q=pocitos'
    )
    expect(q('auto salto toyota')).toBe('department=Salto&q=toyota')
    expect(q('alquiler rocha la paloma')).toBe('department=Rocha&q=la paloma')
    expect(q('alquiler casa en rocha con patio')).toBe('type=casa&department=Rocha&q=patio')
    expect(q('alquiler rivera 2500')).toBe('q=rivera 2500')
    expect(q('alquiler rivera y soca')).toBe('q=rivera y soca')
  })

  it('reads a price limit in the currency of the directory', () => {
    const q = (text: string) => decodeURIComponent(tos(text)[0]!)
    expect(q('auto hasta 8000 dolares')).toBe('/autos-usados-uruguay?priceMax=8000')
    expect(q('auto hasta 8 mil dolares')).toBe('/autos-usados-uruguay?priceMax=8000')
    expect(q('auto hasta 2015')).toBe('/autos-usados-uruguay?yearMax=2015')
    expect(q('alquiler hasta 20.000')).toBe('/alquileres-uruguay?priceMax=20000')
    expect(q('alquiler hasta 500 dolares')).toBe('/alquileres-uruguay')
    expect(q('casa en venta 4 dormitorios')).toBe('/venta-viviendas-uruguay?type=casa&bedrooms=4')
    expect(q('moto hasta 2000 dolares')).toBe('/motos-usadas-uruguay?precioMaxUsd=2000')
    expect(q('terreno hasta 30000 dolares')).toBe('/terrenos-en-venta-uruguay?preciomax=30000')
    expect(q('heladera hasta 20 mil pesos')).toBe(
      '/equipar-casa-uruguay/productos?precioMax=20000&q=heladera'
    )
    expect(q('heladera hasta 500 dolares')).toBe('/equipar-casa-uruguay/productos?q=heladera')
  })

  it('does not read a distance, a size or a year as a price', () => {
    const q = (text: string) => decodeURIComponent(tos(text)[0]!)
    expect(q('auto hasta 100.000 km')).toBe('/autos-usados-uruguay?kmMax=100000')
    expect(q('auto hasta 50 mil km')).toBe('/autos-usados-uruguay?kmMax=50000')
    expect(q('auto hasta 100000km')).toBe('/autos-usados-uruguay?kmMax=100000')
    expect(q('moto hasta 20 mil kilometros')).toBe('/motos-usadas-uruguay?kmMax=20000')
    expect(q('notebook hasta 32 gb ram')).toBe('/computadoras-usadas-uruguay?tipo=notebook')
    expect(q('pc hasta 512gb')).toBe('/computadoras-usadas-uruguay')
    expect(q('terreno hasta 5000 m2')).toBe('/terrenos-en-venta-uruguay')
    expect(q('auto hasta 2 mil')).toBe('/autos-usados-uruguay?priceMax=2000')
    expect(q('auto hasta 2.000')).toBe('/autos-usados-uruguay?priceMax=2000')
    expect(q('auto hasta')).toBe('/autos-usados-uruguay')
  })

  it('reads a range of years', () => {
    const q = (text: string) => decodeURIComponent(tos(text)[0]!)
    const range = '/autos-usados-uruguay?yearMin=2010&yearMax=2015'
    for (const text of ['auto desde 2010 hasta 2015', 'auto 2010 hasta 2015', 'auto 2010 a 2015'])
      expect(q(text), text).toBe(range)
    expect(q('auto desde 2015')).toBe('/autos-usados-uruguay?yearMin=2015')
    expect(q('auto 2015 en adelante')).toBe('/autos-usados-uruguay?yearMin=2015')
    expect(q('moto hasta 2015')).toBe('/motos-usadas-uruguay?anioHasta=2015')
    expect(q('moto honda 2018')).toBe(
      '/motos-usadas-uruguay?marca=honda&anioDesde=2018&anioHasta=2018'
    )
  })

  it('sets the bedrooms only where the filter can say what was asked', () => {
    const q = (text: string) => decodeURIComponent(tos(text)[0]!)
    expect(q('casa en venta 2 o 3 dormitorios')).toBe('/venta-viviendas-uruguay?type=casa')
    expect(q('alquiler casa 2 o 3 dormitorios')).toBe('/alquileres-uruguay?type=casa&bedrooms=2')
    expect(q('alquiler hasta 3 dormitorios')).toBe('/alquileres-uruguay')
  })

  it('a shelf, a sound desk or a case is not a machine', () => {
    for (const query of [
      'reloj de pared',
      'mesa consola',
      'consola de sonido',
      'funda ipad',
      'soporte monitor',
      'joystick ps4',
      'proyector de galaxias',
    ])
      expect(
        tos(query).filter(to =>
          /(?:consolas|tablets|monitores|smartwatches|proyectores)-/.test(to)
        ),
        query
      ).toEqual([])
    expect(tos('ps4 con juegos')[0]).toMatch(/^\/consolas-uruguay/)
    expect(tos('reloj')[0]).toMatch(/^\/smartwatches-uruguay/)
  })

  it('sends another device of a phone maker to its own directory, never to the phones', () => {
    expect(tos('monitor samsung')).toEqual(['/monitores-uruguay?marca=samsung'])
    expect(tos('tablet xiaomi')).toEqual(['/tablets-uruguay?marca=xiaomi'])
    expect(tos('reloj samsung')[0]).toContain('/smartwatches-uruguay')
    expect(tos('lavarropas samsung').filter(to => to.startsWith('/celulares'))).toEqual([])
  })

  it('does not take a "casa de cambio" or a loose word for a directory', () => {
    for (const q of ['casa de cambio', 'comprar dolares', 'disco externo', 'casa'])
      expect(tos(q), q).toEqual([])
  })

  it('ignores punctuation around a model', () => {
    expect(tos('creta?')).toEqual(['/autos-usados-uruguay?q=creta%3F'])
    expect(tos('iphone,13')).toEqual(['/celulares-uruguay?marca=apple'])
  })

  it('uses the page the search was opened on when the words say nothing', () => {
    expect(directorySearch('evo 9', '/autos-usados-uruguay/precios/mitsubishi-lancer')).toEqual({
      basis: 'page',
      links: [expect.objectContaining({ to: '/autos-usados-uruguay?q=evo%209' })],
    })
    expect(tos('evo 9', '/en/autos-usados-uruguay')).toEqual(['/autos-usados-uruguay?q=evo%209'])
    expect(tos('a55', '/celulares-uruguay/samsung-galaxy-a55-128gb')).toEqual([
      '/celulares-uruguay',
    ])
    expect(tos('epson', '/equipar-casa-uruguay/productos/impresora')).toEqual([
      '/equipar-casa-uruguay/productos?q=epson',
    ])
  })

  it('offers nothing when neither the words nor the page name a directory', () => {
    // 17 of the 54 dead ends started on the home page: a currency typo has no directory.
    expect(directorySearch('plutonio verde')).toEqual({ basis: 'none', links: [] })
    expect(directorySearch('plutonio verde', '/')).toEqual({ basis: 'none', links: [] })
    expect(tos('plutonio verde', '/cotizacion/dolar')).toEqual([])
  })

  it('names the words as the basis for the GA4 terms that a typo rescue swallows', () => {
    // "impreza", "compass" and "creta" never reach the empty state: didYouMean rescues them.
    expect(directorySearch('Impreza')).toMatchObject({
      basis: 'query',
      links: [{ id: 'autos', to: '/autos-usados-uruguay?q=Impreza' }],
    })
    const creta = directorySearch('creta', '/autos-usados-uruguay/precios/hyundai-creta')
    expect(['query', 'page']).toContain(creta.basis)
    expect(creta.links[0]).toMatchObject({ id: 'autos', to: '/autos-usados-uruguay?q=creta' })
    for (const q of ['Subaru STI', 'WRX STI', 'Lancer Evolution', 'Audi TT', 'compass'])
      expect(directorySearch(q)).toMatchObject({ basis: 'query', links: [{ id: 'autos' }] })
  })

  it('never links back to the page the search was opened on', () => {
    expect(tos('sapucai', '/en/motos-usadas-uruguay')).not.toContain('/motos-usadas-uruguay')
    expect(tos('sapucai', '/motos-usadas-uruguay')).toEqual([])
    expect(tos('a55', '/celulares-uruguay')).toEqual([])
    expect(tos('iphone 13', '/celulares-uruguay?marca=apple')).toEqual([])
    // Another filter of the same hub is another page: the link stays.
    expect(tos('iphone 13', '/celulares-uruguay?marca=samsung')).toEqual([
      '/celulares-uruguay?marca=apple',
    ])
    expect(tos('hyundai creta', '/autos-usados-uruguay?q=hyundai+creta')).toEqual([])
  })

  it('trims, collapses spaces, caps at the directories own 80 characters, and gives nothing for empty input', () => {
    expect(directorySearchLinks('')).toEqual([])
    expect(directorySearchLinks('   ')).toEqual([])
    expect(tos('  hyundai    creta  ')).toEqual(['/autos-usados-uruguay?q=hyundai%20creta'])
    const long = `hyundai ${'x'.repeat(200)}`
    const [first] = directorySearchLinks(long)
    expect(first!.q).toHaveLength(DIRECTORY_Q_MAX)
    expect(DIRECTORY_Q_MAX).toBe(80)
    expect(tos('auto & cía')).toEqual(['/autos-usados-uruguay?q=c%C3%ADa'])
  })

  it('cuts by code point, so an emoji across the cap cannot break the URL', () => {
    // UTF-16 slicing left a lone surrogate and encodeURIComponent threw (a 500 on /buscar).
    const q = `auto ${'a'.repeat(74)}😀😀`
    expect(() => directorySearchLinks(q)).not.toThrow()
    const links = directorySearchLinks(q)
    expect(links.length).toBeGreaterThan(0)
    for (const l of links) {
      expect(() => decodeURIComponent(l.to)).not.toThrow()
      expect(Array.from(l.q)).toHaveLength(DIRECTORY_Q_MAX)
    }
    expect(() => directorySearchLinks(`${'a'.repeat(79)}😀`, '/autos-usados-uruguay')).not.toThrow()
  })
})

describe('did-you-mean with more than one word', () => {
  const docs = buildSearchIndex(ctx)

  it('does not rescue one word of a two-word query into an unrelated guide', () => {
    // The nav entry carries its production label, the one the probe saw suggested.
    const labelled = buildSearchIndex({
      locale: 'es',
      t: (key: string) => (key === 'nav.queEmpresaAbrir' ? 'Qué empresa abrir' : key),
    })
    // The word alone still rescues (impreza ~ empresa): the directory link under it covers that.
    expect(scoreDocs('impreza', labelled).map(h => h.doc.to)).toContain(
      '/que-empresa-abrir-uruguay'
    )
    const hits = scoreDocs('subaru impreza', labelled)
    expect(hits.map(h => h.doc.to)).not.toContain('/que-empresa-abrir-uruguay')
    expect(hits).toEqual([])
  })

  it('keeps the single-word typo rescue: "cotizacon" and "dolr" still suggest', () => {
    const cotizacion = scoreDocs('cotizacon', docs)
    expect(cotizacion.length).toBeGreaterThan(0)
    expect(cotizacion.every(h => h.suggestion)).toBe(true)
    expect(cotizacion.map(h => h.doc.to)).toContain('/glosario/cotizacion')
    const dolar = scoreDocs('dolr', docs)
    expect(dolar.every(h => h.suggestion)).toBe(true)
    expect(dolar.map(h => h.doc.to)).toContain('/cotizacion/dolar')
  })

  it('still rescues a typo when every other word lands in the document', () => {
    // The typo is the SHORT word here: rescuing only the longest token would miss it.
    const canadian = scoreDocs('canadiense dolr', docs)
    expect(canadian[0]).toMatchObject({ suggestion: true })
    expect(canadian.map(h => h.doc.to)).toContain('/cotizacion/dolar-canadiense')
    const guide = scoreDocs('esconde cotizacon', docs)
    expect(guide.map(h => h.doc.to)).toEqual(['/guias/evitar-comisiones-cambio'])
  })

  it('lets a short absent word ride along with the typo instead of vetoing it', () => {
    const hoy = scoreDocs('cotizacon hoy', docs)
    expect(hoy.length).toBeGreaterThan(0)
    expect(hoy.every(h => h.suggestion)).toBe(true)
    expect(hoy.map(h => h.doc.to)).toContain('/glosario/cotizacion')
    expect(scoreDocs('subaru impreza', docs)).toEqual([])
  })
})

describe('the dead-end report', () => {
  it('reports a query once per opening, whatever its case, accents or spacing', () => {
    const r = createDeadEndReporter()
    expect(r.shouldReport('Subaru Impreza')).toBe(true)
    expect(r.shouldReport('subaru   impreza ')).toBe(false)
    expect(r.shouldReport('SUBARÚ IMPREZA')).toBe(false)
    expect(r.shouldReport('subaru')).toBe(true)
    expect(r.shouldReport('   ')).toBe(false)
    r.reset()
    expect(r.shouldReport('subaru impreza')).toBe(true)
  })
})

describe('where the directory links render', () => {
  const palette = read('components/SearchPalette.vue')
  const page = read('pages/buscar.vue')
  const component = read('components/SearchDirectoryLinks.vue')

  it('sit in the palette empty state, before the Ask-AI link, with the page it was opened on', () => {
    const empty = palette.slice(
      palette.indexOf('v-else-if="!amountHit" class="search-palette__empty"')
    )
    const links = empty.indexOf('<SearchDirectoryLinks')
    expect(links).toBeGreaterThan(-1)
    expect(links).toBeLessThan(empty.indexOf('search.askAiEmpty'))
    expect(empty).toMatch(/<SearchDirectoryLinks[^>]*:from-path="route\.fullPath"/)
    expect(empty).toMatch(/<SearchDirectoryLinks[^>]*@navigate="open = false"/)
  })

  it('sit under the rows of the palette, before the see-all link', () => {
    const results = palette.slice(palette.indexOf('<template v-else-if="hasResults">'))
    const block = results.slice(0, results.indexOf('</template>'))
    const links = block.indexOf('<SearchDirectoryLinks')
    expect(links).toBeGreaterThan(-1)
    expect(links).toBeLessThan(block.indexOf('search-palette__see-all'))
    expect(block.slice(links)).toMatch(
      /^<SearchDirectoryLinks\s+v-if="search\.directories\.length"/
    )
    expect(block.slice(links)).toMatch(/^<SearchDirectoryLinks[^>]*:from-path="route\.fullPath"/)
  })

  it('sit in /buscar above the rows, whether or not there are any', () => {
    const links = page.indexOf('<SearchDirectoryLinks v-if="search.directories.length"')
    expect(links).toBeGreaterThan(-1)
    expect(links).toBeLessThan(page.indexOf('<SearchResults v-if="results.length"'))
  })

  it('open with Enter when no page answers', () => {
    expect(palette).toMatch(/else if \(search\.value\.directories\[0\]\) go\(/)
  })

  it('build every href through localePath and take their names from the menu', () => {
    expect(component).toMatch(/localePath\(link\.path\)/)
    const es = JSON.parse(read('i18n/locales/json/es.json')) as { nav: Record<string, string> }
    const keys = [...component.matchAll(/'nav\.(\w+)'/g)].map(m => m[1]!)
    expect(keys).toHaveLength(21)
    for (const key of keys) expect(es.nav[key], key).toBeTruthy()
    expect(component).toContain('data-cta="search-directory"')
  })

  it('take the theme link colour, which clears AA in both themes (info teal is 4.3:1)', () => {
    expect(component).toContain('color: rgb(var(--v-theme-link))')
    expect(component).not.toMatch(/color:\s*rgb\(var\(--v-theme-info\)\)/)
  })
})

describe('search tracking', () => {
  const palette = read('components/SearchPalette.vue')
  const page = read('pages/buscar.vue')

  it('sends search_term next to q on every search event', () => {
    expect(palette).toMatch(
      /track\('search_select', \{\s*q: query\.value,\s*search_term: query\.value/
    )
    expect(palette).toMatch(/track\('search_no_results', \{ q, search_term: q \}\)/)
    expect(page).toMatch(
      /track\('search_results_view', \{\s*q: query\.value,\s*search_term: query\.value/
    )
  })

  it('resets the dead-end report on each opening, reports on the settled pause, not on close', () => {
    const openWatch = palette.slice(palette.indexOf('watch(\n  open,'))
    expect(openWatch.slice(0, openWatch.indexOf('{ immediate: true }'))).toContain(
      'deadEnds.reset()'
    )
    expect(palette).toMatch(
      /setTimeout\(\(\) => \{[^}]*deadEnds\.shouldReport\(q\)\) track\('search_no_results'/
    )
    const onClosed = palette.slice(palette.indexOf('function onClosed'))
    const body = onClosed.slice(0, onClosed.indexOf('\n}'))
    expect(body).not.toContain('search_no_results')
    expect(body).not.toContain('deadEnds')
  })
})
