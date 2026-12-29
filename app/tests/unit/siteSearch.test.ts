import { describe, expect, it, vi } from 'vitest'
import { createSearchPlaces } from '../../server/utils/searchPlaces'
import { siteNavDocs } from '../../server/utils/siteNavIndex'
import { carsPageParams, normalizeCarsQuery } from '../../utils/cars'
import { computerNormalizeQuery, computerQueryParams } from '../../utils/computadoras'
import { cortacespedNormalizeQuery, cortacespedQueryParams } from '../../utils/cortacesped'
import { equiparProductosNormalize, equiparProductosParams } from '../../utils/equiparProductos'
import { landNormalizeQuery, landQueryParams } from '../../utils/land'
import { motoNormalizeQuery, motoQueryParams } from '../../utils/motos'
import { normalizePropertySalesQuery, propertySalesQueryToParams } from '../../utils/propertySales'
import { normalizeRentalQuery, rentalQueryToParams } from '../../utils/rentals'
import { directorySearchLinks } from '../../utils/searchDirectories'
import { placeDocs, slugTitle } from '../../utils/searchPlaces'
import { allWordsPattern } from '../../utils/searchText'
import { solarEquipmentNormalize, solarEquipmentParams } from '../../utils/solarEquipment'
import {
  tecnologiaNormalizeQuery,
  tecnologiaQueryParams,
  type TecnologiaCategory,
} from '../../utils/tecnologia'
import { makeDoc, scoreDocs } from '../../utils/siteNav'
import { pickPlaces, placeResult, placeRow, siteSearch } from '../../utils/siteSearch'

const page = (to: string, title: string, keywords: string[] = []) =>
  makeDoc({ id: to, type: 'page', section: 'site', title, description: '', icon: '', to, keywords })
const tos = (results: ReturnType<typeof scoreDocs>) => results.map(result => result.doc.to)

describe('the filters a directory link sets', () => {
  type Write = (filters: Record<string, string>) => Record<string, string>
  const tech = (category: TecnologiaCategory, filters: Record<string, string>) =>
    tecnologiaQueryParams(tecnologiaNormalizeQuery(filters, category))
  const WRITE: Readonly<Record<string, Write>> = {
    autos: filters => carsPageParams(normalizeCarsQuery(filters)),
    computadoras: filters => computerQueryParams(computerNormalizeQuery(filters)),
    alquileres: filters => rentalQueryToParams(normalizeRentalQuery(filters)),
    ventas: filters => propertySalesQueryToParams(normalizePropertySalesQuery(filters)),
    terrenos: filters => landQueryParams(landNormalizeQuery(filters)),
    motos: filters => motoQueryParams(motoNormalizeQuery(filters)),
    equipar: filters => equiparProductosParams(equiparProductosNormalize(filters)),
    cortadoras: filters => cortacespedQueryParams(cortacespedNormalizeQuery(filters)),
    solar: filters => solarEquipmentParams(solarEquipmentNormalize(filters)),
    consolas: filters => tech('consola', filters),
    tablets: filters => tech('tablet', filters),
    monitores: filters => tech('monitor', filters),
    relojes: filters => tech('smartwatch', filters),
    lectores: filters => tech('ereader', filters),
    proyectores: filters => tech('proyector', filters),
  }

  // A value the directory does not know is dropped in silence: the link would open everything.
  it.each([
    'auto automatico electrico salto',
    'auto desde 2010 hasta 2015 hasta 100.000 km',
    'moto desde 2015 hasta 3000 dolares',
    'moto hasta 20 mil km',
    'terreno rocha hasta 30000 dolares',
    'heladera hasta 20 mil pesos',
    'tractor cortacesped hasta 3000 dolares',
    'panel solar hasta 500 dolares',
    'ps5 usada hasta 20000',
    'xbox series s',
    'nintendo switch oled',
    'steam deck',
    'ipad air usado',
    'tablet samsung montevideo',
    'monitor gamer 27 144hz',
    'monitor curvo samsung usado',
    'apple watch usado',
    'kindle',
    'mini proyector',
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
    'auto hasta 8000 dolares',
    'notebook hasta 300 dolares',
    'alquiler hasta 20000',
    'casa en venta hasta 150000 4 dormitorios',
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

  it('names the PC parts and their models as people write them', () => {
    const docs = placeDocs(
      [
        'placas-de-video',
        'placas-de-video/rtx-3060-ti',
        'procesadores/ryzen-5-5600x',
        'procesadores/i5-12400f',
        'memorias-ram/ddr4-16gb',
        'fuentes/650w',
        'mothers/b550',
        'discos/hdd-1tb',
        'discos/nvme-1tb',
        'discos/ssd-1tb',
      ].map(path => `/componentes-pc-uruguay/${path}`)
    )
    expect(docs.map(doc => doc.title)).toEqual([
      'Placas de video, por modelo',
      'RTX 3060 Ti',
      'Ryzen 5 5600X',
      'Core i5 12400F',
      'DDR4 16 GB',
      'Fuente 650 W',
      'Mother B550',
      'HDD 1 TB',
      'NVMe 1 TB',
      'SSD 1 TB',
    ])
    expect(tos(scoreDocs('rtx 3060', docs))).toEqual([
      '/componentes-pc-uruguay/placas-de-video/rtx-3060-ti',
    ])
    // As people write it: the unit next to the number, and the name of the part.
    for (const [query, path] of [
      ['fuente 650w', 'fuentes/650w'],
      ['fuente de 650w', 'fuentes/650w'],
      ['650w', 'fuentes/650w'],
      ['memoria ram ddr4 16gb', 'memorias-ram/ddr4-16gb'],
      ['procesador i5 12400f', 'procesadores/i5-12400f'],
      ['ssd nvme 1tb', 'discos/nvme-1tb'],
      ['disco hdd 1tb', 'discos/hdd-1tb'],
    ] as const)
      expect([query, ...tos(scoreDocs(query, docs, false))]).toEqual([
        query,
        `/componentes-pc-uruguay/${path}`,
      ])
    // Every disk is on a page called «Discos SSD y HDD»: a hard disk does not answer for it.
    expect(tos(scoreDocs('ssd 1tb', docs, false))).toEqual([
      '/componentes-pc-uruguay/discos/ssd-1tb',
      '/componentes-pc-uruguay/discos/nvme-1tb',
    ])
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

describe('the pages of the database next to the others', () => {
  const many = (...families: Array<[prefix: string, slugs: string[]]>) =>
    placeDocs(families.flatMap(([prefix, slugs]) => slugs.map(slug => prefix + slug)))
  const PLACES = many(
    ['/celulares-uruguay/', [...Array(12).keys()].map(i => `motorola-moto-g${i}4-128gb`)],
    ['/motos-usadas-uruguay/', [...Array(12).keys()].map(i => `honda-wave-${i}`)],
    ['/supermercado/', [...Array(12).keys()].map(i => `supermercado-del-barrio-${i}-${900 + i}`)],
    ['/mutualista/', ['casmu', 'medica-uruguaya', 'asociacion-espanola', 'circulo-catolico']],
    ['/negocios-uruguay/dentistas/', ['pocitos', 'centro', 'cordon', 'malvin', 'salto', 'rivera']],
    ['/bicicletas-electricas-uruguay/', [...Array(9).keys()].map(i => `velo-e${i}0`)],
    ['/monopatines-electricos-uruguay/', [...Array(9).keys()].map(i => `xiaomi-m${i}`)],
    ['/autos-usados-uruguay/precios/', ['toyota-hilux', 'toyota-hilux-pick-up']]
  )
  const rows = (query: string) =>
    siteSearch(query, siteNavDocs(), pickPlaces(scoreDocs(query, PLACES), 8))
      .results.slice(0, 8)
      .map(result => result.doc.to)

  // The palette draws eight rows. Each of these had lost its page to eight single things.
  it.each([
    ['moto', '/motos-usadas-uruguay'],
    ['supermercado', '/precios-de-supermercado-uruguay'],
    ['mutualista', '/cambiar-de-mutualista-uruguay'],
    ['dentista', '/precios-dentista-uruguay'],
    ['bicicleta', '/bicicletas-electricas-uruguay'],
    ['monopatin', '/monopatines-electricos-uruguay'],
  ])('%s keeps %s among the first', (query, path) => {
    expect(rows(query).slice(0, 5)).toContain(path)
  })

  it('fills the rows nobody else wants with the rest of the family, last', () => {
    const phones = Array.from({ length: 12 }, (_, i) => ({
      doc: page(`/celulares-uruguay/iphone-${i}`, `iPhone ${i}`),
      score: 70,
    }))
    const picked = pickPlaces(phones, 8)
    expect(picked).toHaveLength(8)
    expect(picked.map(result => result.score)).toEqual([59, 59, 59, 1, 1, 1, 1, 1])
  })

  it('still answers with the thing when the words name it', () => {
    expect(rows('hilux')[0]).toBe('/autos-usados-uruguay/precios/toyota-hilux')
    expect(rows('dentista pocitos')[0]).toBe('/negocios-uruguay/dentistas/pocitos')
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

  it('does not wait for a sitemap that is still being built', async () => {
    vi.useFakeTimers()
    const places = createSearchPlaces(() => new Promise(() => {}))
    const answer = places.docs()
    await vi.advanceTimersByTimeAsync(1500)
    expect(await answer).toEqual([])
    vi.useRealTimers()
  })

  it('answers with nothing when there never was a list', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const places = createSearchPlaces(() => Promise.reject(new Error('down')))
    expect(await places.docs()).toEqual([])
    warn.mockRestore()
  })
})
