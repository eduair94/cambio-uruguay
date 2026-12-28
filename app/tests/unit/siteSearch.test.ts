import { describe, expect, it, vi } from 'vitest'
import { createSearchPlaces } from '../../server/utils/searchPlaces'
import { carsPageParams, normalizeCarsQuery } from '../../utils/cars'
import { computerNormalizeQuery, computerQueryParams } from '../../utils/computadoras'
import { landNormalizeQuery, landQueryParams } from '../../utils/land'
import { normalizePropertySalesQuery, propertySalesQueryToParams } from '../../utils/propertySales'
import { normalizeRentalQuery, rentalQueryToParams } from '../../utils/rentals'
import { directorySearchLinks } from '../../utils/searchDirectories'
import { placeDocs, slugTitle } from '../../utils/searchPlaces'
import { allWordsPattern } from '../../utils/searchText'
import { makeDoc, scoreDocs } from '../../utils/siteNav'
import { placeResult, placeRow, siteSearch } from '../../utils/siteSearch'

const page = (to: string, title: string, keywords: string[] = []) =>
  makeDoc({ id: to, type: 'page', section: 'site', title, description: '', icon: '', to, keywords })
const tos = (results: ReturnType<typeof scoreDocs>) => results.map(result => result.doc.to)

describe('the filters a directory link sets', () => {
  type Write = (filters: Record<string, string>) => Record<string, string>
  const WRITE: Readonly<Record<string, Write>> = {
    autos: filters => carsPageParams(normalizeCarsQuery(filters)),
    computadoras: filters => computerQueryParams(computerNormalizeQuery(filters)),
    alquileres: filters => rentalQueryToParams(normalizeRentalQuery(filters)),
    ventas: filters => propertySalesQueryToParams(normalizePropertySalesQuery(filters)),
    terrenos: filters => landQueryParams(landNormalizeQuery(filters)),
  }

  // A value the directory does not know is dropped in silence: the link would open everything.
  it.each([
    'auto automatico electrico salto',
    'auto hibrido suv',
    'camioneta diesel pickup 2015',
    'auto nafta sedan',
    'furgon utilitario',
    'minipc',
    'all in one salto',
    'macbook',
    'notebook lenovo',
    'placa de video',
    'placa madre',
    'procesador ryzen',
    'memoria ram ddr4',
    'disco duro notebook',
    'monoambiente alquiler',
    'alquiler casa 2 dormitorios dueño directo rocha',
    'cochera',
    'casa en venta 3 dormitorios maldonado dueño directo',
    'chacra canelones',
    'terreno campo',
  ])('%s: the directory keeps every one', query => {
    const links = directorySearchLinks(query).filter(link => WRITE[link.id])
    expect(links.length).toBeGreaterThan(0)
    for (const link of links) {
      const filters = Object.fromEntries(new URLSearchParams(link.search))
      expect(WRITE[link.id]!(filters), link.to).toEqual(filters)
    }
  })
})

describe('allWordsPattern', () => {
  const finds = (query: string, text: string) => new RegExp(allWordsPattern(query), 'i').test(text)

  it('asks for every word, in any order, with or without accents', () => {
    expect(finds('hilux toyota', 'Toyota Hilux 2.8 SRV')).toBe(true)
    expect(finds('automatico', 'Suzuki Vitara Automático')).toBe(true)
    expect(finds('hilux ford', 'Toyota Hilux 2.8 SRV')).toBe(false)
  })

  it('reads the text as text', () => {
    expect(finds('a.b', 'axb')).toBe(false)
    expect(() => finds('(((', 'x')).not.toThrow()
  })
})

describe('placeDocs', () => {
  it('writes the pages of the database from their address', () => {
    const docs = placeDocs([
      '/autos-usados-uruguay/precios/toyota-hilux',
      '/celulares-uruguay/apple-iphone-13-128gb',
      '/autos-usados-uruguay/preguntas/autos-automaticos-hasta-25000-dolares',
      '/descuentos-con-tarjeta-uruguay/marca/mcdonalds',
    ])
    expect(docs.map(doc => doc.title)).toEqual([
      'Toyota Hilux usado',
      'Apple iPhone 13 128 GB',
      'Autos automáticos hasta 25.000 dólares',
      'Descuentos en Mcdonalds',
    ])
    expect(tos(scoreDocs('hilux', docs))).toEqual(['/autos-usados-uruguay/precios/toyota-hilux'])
  })

  it('leaves out lists, pages nobody described and other languages', () => {
    expect(
      placeDocs([
        '/autos-usados-uruguay/vendidos',
        '/motos-usadas-uruguay/mas-vistas',
        '/guias/algo',
        '/en/autos-usados-uruguay/precios/toyota-hilux',
      ])
    ).toEqual([])
  })

  it('starts a title with a capital letter except in a name that has none', () => {
    expect(slugTitle('el-clon')).toBe('El Clon')
    expect(slugTitle('iphone-15')).toBe('iPhone 15')
  })
})

describe('siteSearch', () => {
  const docs = [page('/a', 'Cocina económica'), page('/b', 'Patente de rodados', ['auto'])]
  const places = scoreDocs('hilux', placeDocs(['/autos-usados-uruguay/precios/toyota-hilux']))

  it('puts the pages of the database with the rest', () => {
    const { results, directories, deadEnd } = siteSearch('hilux', docs, places)
    expect(tos(results)).toEqual(['/autos-usados-uruguay/precios/toyota-hilux'])
    expect(directories[0]!.to).toBe('/autos-usados-uruguay?q=hilux')
    expect(deadEnd).toBe(false)
  })

  it('keeps a row whole on its way through the API', () => {
    const [row] = places
    const back = placeResult(JSON.parse(JSON.stringify(placeRow(row!))))
    expect(back).toMatchObject({ score: row!.score, doc: { to: row!.doc.to, type: 'listing' } })
  })

  it('prefers the directory that knows a word to a page spelt alike', () => {
    const typo = siteSearch('cochera', [page('/a', 'Cochero')])
    expect(typo).toMatchObject({ results: [], suggestion: false, deadEnd: false })
    expect(typo.directories[0]!.to).toBe('/alquileres-uruguay?type=garaje')
  })

  it('does not offer the cars to a question about their licence', () => {
    expect(siteSearch('patente auto', docs)).toMatchObject({ directories: [], deadEnd: false })
  })

  it('says nothing was found only when neither a page nor a directory answers', () => {
    expect(siteSearch('plutonio verde', docs).deadEnd).toBe(true)
    expect(siteSearch('', docs)).toMatchObject({ results: [], deadEnd: false })
  })
})

describe('the pages of the database on the server', () => {
  const PATHS = ['/autos-usados-uruguay/precios/toyota-hilux']

  it('reads the sitemap once for every search of the hour', async () => {
    let now = 1
    const read = vi.fn(async () => PATHS)
    const places = createSearchPlaces(read, () => now)
    const [first, second] = await Promise.all([places.docs(), places.docs()])
    expect(first).toHaveLength(1)
    expect(second).toBe(first)
    expect(read).toHaveBeenCalledTimes(1)
    now += 61 * 60 * 1000
    // The list it has answers while the new one is read.
    expect(await places.docs()).toBe(first)
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('keeps the last list when the sitemap fails, and does not insist', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    let now = 1
    const read = vi.fn(async (): Promise<string[]> => PATHS)
    const places = createSearchPlaces(read, () => now)
    const first = await places.docs()
    read.mockRejectedValue(new Error('down'))
    now += 61 * 60 * 1000
    await places.docs()
    await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(1))
    expect(await places.docs()).toBe(first)
    expect(read).toHaveBeenCalledTimes(2)
    warn.mockRestore()
  })

  it('answers with nothing when there never was a list', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const places = createSearchPlaces(() => Promise.reject(new Error('down')))
    expect(await places.docs()).toEqual([])
    warn.mockRestore()
  })
})
