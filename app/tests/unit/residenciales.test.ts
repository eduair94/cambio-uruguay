// El directorio de residenciales: qué entra en cada zona, los filtros con sus conteos, y lo que las
// páginas dicen de sí mismas.
import { describe, expect, it } from 'vitest'
import { pageTitle } from '../../utils/pageSeo'
import {
  RESIDENCIAL_FEATURE_KEYS,
  RESIDENCIAL_SERVICES,
  RESIDENCIAL_ZONES,
  RESIDENCIALES_PATH,
  RESIDENCIALES_PER_PAGE,
  type ResidencialEntry,
  type ResidencialesDocument,
  residencialBusinessNode,
  residencialDescription,
  residencialEntry,
  residencialFicha,
  residencialGroupRows,
  residencialIndexable,
  residencialListings,
  residencialMapsUrl,
  residencialMonth,
  residencialPath,
  residencialPhone,
  residencialPlace,
  residencialTitle,
  residencialZone,
  residencialZoneTitle,
  residencialesChips,
  residencialesDepartment,
  residencialesFilterKeys,
  residencialesList,
  residencialesMap,
  residencialesNear,
  residencialesNormalizeQuery,
  residencialesQueryParams,
  residencialesQueryWithout,
  residencialServiceQuotes,
} from '../../utils/residenciales'
import {
  RESIDENCIALES_CHECKS,
  RESIDENCIALES_FAQ,
  RESIDENCIALES_PRICE_ADS,
  RESIDENCIALES_SOURCES,
} from '../../utils/residencialesContent'
import { normalizeSharePath } from '../../utils/sharedLinks'
import { SITE_SERVICES } from '../../../classes/residenciales/services'

function entry(name: string, patch: Partial<ResidencialEntry> = {}): ResidencialEntry {
  return residencialEntry({
    id: name,
    name,
    status: 'habilitado',
    department: 'Montevideo',
    locality: 'Montevideo',
    area: 'Pocitos',
    address: 'Bv. España 2488',
    phones: ['27120590'],
    places: 20,
    registeredIn: null,
    socialCertificate: true,
    lastLicensed: null,
    ...patch,
  })
}
const COSTA = { department: 'Canelones', locality: 'Ciudad de la Costa', area: 'Solymar' }
const entries = [
  entry('Zafiro', { places: 57 }),
  entry('Ágata'),
  entry('Prado Norte', { area: 'Prado, Nueva Savona', status: 'registro', places: null }),
  entry('Casa Carrasco', { area: 'Carrasco Norte', status: 'certificado-social', places: null }),
  entry('Los Pinos', { ...COSTA, address: null, phones: ['099123456'] }),
  entry('Hogar Salto', { department: 'Salto', locality: 'Salto', area: null, status: 'registro' }),
]
const doc: ResidencialesDocument = {
  readAt: '2026-12-26',
  editions: {
    licensed: '2026-06',
    licensedUrl: 'https://www.gub.uy/x.pdf',
    social: '2026-01-12',
    registry: '2024-07',
  },
  entries,
}
const zone = (slug: string) => residencialZone(slug)!
const search = (raw: Record<string, unknown> = {}, slug?: string) => {
  const place = slug ? zone(slug) : null
  return residencialesList(doc, place, residencialesNormalizeQuery(place, raw))
}
const names = (raw?: Record<string, unknown>, slug?: string) =>
  search(raw, slug).items.map(item => item.name)

describe('la búsqueda', () => {
  it('pone primero a los habilitados y después sigue el orden del trámite', () => {
    expect(names()).toEqual([
      'Ágata',
      'Los Pinos',
      'Zafiro',
      'Casa Carrasco',
      'Hogar Salto',
      'Prado Norte',
    ])
    expect(names({ orden: 'plazas' })[0]).toBe('Zafiro')
    expect(names({ orden: 'nombre' }).slice(0, 2)).toEqual(['Ágata', 'Casa Carrasco'])
  })

  it('encuentra por nombre, calle, barrio o teléfono, sin tildes', () => {
    expect(names({ q: 'agata' })).toEqual(['Ágata'])
    expect(names({ q: 'espana 2488 zafiro' })).toEqual(['Zafiro'])
    expect(names({ q: 'solymar' })).toEqual(['Los Pinos'])
    expect(names({ q: '099123456' })).toEqual(['Los Pinos'])
  })

  it('un filtro acepta varios valores y cuenta sin contarse a sí mismo', () => {
    expect(names({ departamento: 'salto,canelones' })).toEqual(['Los Pinos', 'Hogar Salto'])
    const { facets, matched } = search({ departamento: 'salto', estado: 'registro' })
    expect(matched).toBe(1)
    expect(facets.departamento.map(option => [option.value, option.count])).toEqual([
      ['montevideo', 1],
      ['salto', 1],
    ])
    expect(facets.lugar.map(option => option.label)).toEqual(['Salto'])
  })

  it('lo inventado en la URL se ignora y lo elegido se puede sacar aunque quede en cero', () => {
    expect(
      residencialesQueryParams(
        residencialesNormalizeQuery(null, {
          departamento: 'narnia',
          estado: 'x',
          orden: '$where',
          pagina: '-3',
          utm_source: 'x',
        })
      )
    ).toEqual({})
    const none = search({ departamento: 'rivera' })
    expect(none.matched).toBe(0)
    expect(none.facets.departamento.find(option => option.value === 'rivera')?.count).toBe(0)
  })

  it('las fichitas nombran lo elegido y al sacar una vuelve a la primera página', () => {
    const query = residencialesNormalizeQuery(null, { q: 'sol', lugar: 'pocitos', pagina: '2' })
    expect(residencialesChips(query, search().facets).map(chip => chip.label)).toEqual([
      '«sol»',
      'Pocitos',
    ])
    expect(residencialesQueryWithout(query, ['lugar'])).toMatchObject({ lugar: '', pagina: 1 })
  })

  it('corta por página y sin documento contesta la misma forma, vacía', () => {
    const many = { ...doc, entries: Array.from({ length: 30 }, (_, index) => entry(`R${index}`)) }
    const second = residencialesList(many, null, residencialesNormalizeQuery(null, { pagina: '2' }))
    expect(second.items).toHaveLength(30 - RESIDENCIALES_PER_PAGE)
    expect(residencialesList(null, null, residencialesNormalizeQuery(null, {}))).toMatchObject({
      items: [],
      matched: 0,
      editions: null,
      unavailable: true,
      summary: { total: 0, groups: [] },
    })
  })
})

describe('las zonas', () => {
  it('cada una muestra sólo lo suyo y filtra por lo que falta', () => {
    expect(names({}, 'pocitos')).toEqual(['Ágata', 'Zafiro'])
    expect(names({}, 'carrasco')).toEqual(['Casa Carrasco'])
    expect(names({}, 'ciudad-de-la-costa')).toEqual(['Los Pinos'])
    // El departamento ya está puesto: en la URL no cambia nada.
    expect(names({ departamento: 'salto' }, 'montevideo')).toHaveLength(4)
    expect(residencialesFilterKeys(zone('montevideo'))).toEqual(['lugar', 'estado', 'tiene'])
    expect(residencialesFilterKeys(zone('pocitos'))).toEqual(['estado', 'tiene'])
  })

  it('el resumen cuenta toda la zona aunque haya filtros puestos', () => {
    const { summary, matched } = search({ estado: 'registro' }, 'montevideo')
    expect(matched).toBe(1)
    expect(summary).toMatchObject({ total: 4, places: 77 })
    expect(summary.byStatus).toMatchObject({ habilitado: 2, registro: 1, 'certificado-social': 1 })
    expect(summary.groups[0]).toEqual({
      value: 'pocitos',
      label: 'Pocitos',
      licensed: 2,
      places: 77,
      total: 2,
    })
  })

  it('enlaza la página de la zona si existe en ese idioma, y si no la lista filtrada', () => {
    const { groups } = search().summary
    const rows = (zonePages: boolean) =>
      residencialGroupRows(groups, null, { localePath: path => path, zonePages })
    expect(rows(true).map(row => row.href)).toContain(`${RESIDENCIALES_PATH}/montevideo`)
    expect(rows(false).map(row => row.href)).toContain(
      `${RESIDENCIALES_PATH}?departamento=montevideo#lista`
    )
    expect(rows(true)[0]).toMatchObject({ label: 'Montevideo', meta: '2 habilitados de 4' })
    // «Carrasco» junta dos barrios: el enlace de uno de ellos lleva a la lista de ese barrio.
    const places = residencialGroupRows(
      search({}, 'montevideo').summary.groups,
      zone('montevideo'),
      {
        localePath: path => path,
        zonePages: true,
      }
    )
    expect(places.map(row => row.href)).toEqual([
      `${RESIDENCIALES_PATH}/pocitos`,
      `${RESIDENCIALES_PATH}/montevideo?lugar=carrasco-norte#lista`,
      `${RESIDENCIALES_PATH}/prado`,
    ])
  })

  it('ningún título pasa de lo que muestra Google', () => {
    for (const item of RESIDENCIAL_ZONES)
      expect(pageTitle(residencialZoneTitle(item)).length, item.slug).toBeLessThanOrEqual(60)
    expect(new Set(RESIDENCIAL_ZONES.map(item => item.slug)).size).toBe(RESIDENCIAL_ZONES.length)
  })
})

describe('cómo se escribe cada dato', () => {
  it('el lugar, el mes y el teléfono', () => {
    expect(residencialPlace(entries[4]!)).toBe('Solymar, Ciudad de la Costa, Canelones')
    expect(residencialPlace(entries[2]!)).toBe('Prado / Nueva Savona, Montevideo')
    expect(residencialPlace(entries[5]!)).toBe('Salto')
    expect(residencialMonth('2026-06')).toBe('junio de 2026')
    expect(residencialPhone('27120590')).toBe('2712 0590')
    expect(residencialPhone('099123456')).toBe('099 123 456')
    expect(residencialMapsUrl(entries[0]!)).toContain('Bv.+Espa%C3%B1a+2488')
  })

  it('cada exigencia nombra su artículo y cada fuente es un enlace seguro', () => {
    for (const check of RESIDENCIALES_CHECKS) expect(check.article).toMatch(/^arts?\. \d/)
    // Los avisos de docs/app/RESIDENCIALES.md, «Los precios», en miles de pesos.
    const ads = [
      19, 24.5, 25, 25, 25, 28, 28, 30, 30, 32, 32, 35, 35, 35, 35, 38, 38, 39, 40, 45, 65,
    ].map(price => price * 1000)
    expect(RESIDENCIALES_PRICE_ADS).toMatchObject({
      count: ads.length,
      min: ads[0],
      low: ads[5],
      high: ads[15],
      max: ads[20],
    })
    for (const source of RESIDENCIALES_SOURCES) expect(source.url).toMatch(/^https:\/\//)
    expect(new Set(RESIDENCIALES_FAQ.map(item => item.id)).size).toBe(RESIDENCIALES_FAQ.length)
  })
})

// Tres casas con lo que se averiguó de cada una: puntaje, punto en el mapa, sitio web y servicios.
const google = (rating: number | null, count: number, closed = false) => ({
  placeId: `place-${count}`,
  rating,
  count,
  closed,
  day: '2026-12-26',
})
const rich = {
  ...doc,
  entries: [
    entry('Una opinión', {
      slug: 'una-opinion',
      lat: -34.9,
      lng: -56.15,
      google: google(5, 1),
      website: 'https://www.red.com.uy/pocitos',
      photos: ['https://www.red.com.uy/1.jpg', 'https://www.red.com.uy/2.jpg'],
      services: ['jardin', 'enfermeria'],
    }),
    entry('Muy opinado', {
      slug: 'muy-opinado',
      lat: -34.91,
      lng: -56.15,
      google: google(4.8, 60),
      website: 'https://red.com.uy',
      services: ['enfermeria'],
    }),
    entry('Cerró', {
      slug: 'cerro',
      lat: -34.901,
      lng: -56.15,
      google: google(4, 9, true),
      status: 'registro',
    }),
    entry('Sin punto', { slug: 'sin-punto', status: 'registro', registeredIn: 2019 }),
  ],
} satisfies ResidencialesDocument
const richSearch = (raw: Record<string, unknown>) =>
  residencialesList(rich, null, residencialesNormalizeQuery(null, raw))

describe('lo averiguado de cada casa', () => {
  it('«Que tenga» pide todo a la vez y cuenta lo que queda si se suma otra cosa', () => {
    expect(richSearch({ tiene: 'enfermeria' }).matched).toBe(2)
    const { items, facets } = richSearch({ tiene: 'enfermeria,jardin' })
    expect(items.map(item => item.name)).toEqual(['Una opinión'])
    expect(facets.tiene.map(option => [option.value, option.count])).toEqual([
      ['fotos', 1],
      ['web', 1],
      ['opiniones', 1],
      ['enfermeria', 1],
      ['jardin', 1],
    ])
    const query = residencialesNormalizeQuery(null, { tiene: 'enfermeria,jardin,inventado' })
    expect(residencialesChips(query, facets)[0]!.label).toBe(
      'Enfermería + Jardín o espacio al aire libre'
    )
  })

  it('un 5 con una sola opinión no le gana a un 4,8 con sesenta', () => {
    expect(richSearch({ orden: 'google' }).items.map(item => item.name)).toEqual([
      'Muy opinado',
      'Una opinión',
      'Cerró',
      'Sin punto',
    ])
  })

  it('la lista lleva una sola foto por casa y la ficha todas', () => {
    expect(richSearch({ tiene: 'fotos' }).items[0]!.photos).toHaveLength(1)
    expect(residencialFicha(rich, 'una-opinion', null)!.entry.photos).toHaveLength(2)
  })

  it('el mapa trae los que tienen punto y dice cuántos quedaron afuera', () => {
    const query = residencialesNormalizeQuery(null, { vista: 'mapa', pagina: '3' })
    const { items, total } = residencialesMap(rich, null, query)
    expect([items.length, total]).toEqual([3, 4])
    expect(residencialesQueryParams(query)).toEqual({ vista: 'mapa', pagina: '3' })
    const where = (raw: Record<string, unknown>, slug?: string) =>
      residencialesDepartment(
        slug ? zone(slug) : null,
        residencialesNormalizeQuery(slug ? zone(slug) : null, raw)
      )
    expect(where({ departamento: 'salto' })).toBe('Salto')
    expect(where({ departamento: 'salto,rivera' })).toBeNull()
    expect(where({}, 'canelones')).toBe('Canelones')
  })

  it('los más cercanos van por distancia, sin los cerrados', () => {
    const near = residencialesNear(rich.entries, { lat: -34.9, lng: -56.15 }, 5)
    expect(near.map(item => item.entry.name)).toEqual(['Una opinión', 'Muy opinado'])
    expect(near[1]!.km).toBeCloseTo(1.11, 1)
  })

  it('la ficha junta las otras casas del mismo sitio web y las cercanas', () => {
    const ficha = residencialFicha(rich, 'una-opinion', null)!
    expect(ficha.sameSite.map(item => item.slug)).toEqual(['muy-opinado'])
    expect(ficha.nearby.map(item => item.entry.slug)).toEqual(['muy-opinado'])
    expect(residencialFicha(rich, 'no-existe', null)).toBeNull()
    expect(residencialPath(ficha.entry)).toBe(`${RESIDENCIALES_PATH}/residencial/una-opinion`)
  })

  it('se indexa sólo la ficha que dice algo más que un renglón de una planilla', () => {
    const [full, , closed, bare] = rich.entries
    expect(residencialIndexable(full!)).toBe(true)
    expect(residencialIndexable(closed!)).toBe(false)
    expect(residencialIndexable(bare!)).toBe(false)
    expect(residencialIndexable({ ...bare!, status: 'habilitado' })).toBe(true)
    expect(residencialIndexable({ ...full!, slug: null })).toBe(false)
  })

  it('una ficha escrita antes de averiguar nada se lee igual', () => {
    const old = residencialEntry({ id: 'a', name: 'Vieja' })
    expect(old).toMatchObject({ slug: null, photos: [], services: [], google: null })
    expect(residencialPath(old)).toBeNull()
  })

  it('título, descripción y datos estructurados dicen el lugar y nunca un puntaje propio', () => {
    const [full] = rich.entries
    expect(residencialTitle(full!)).toBe('Residencial Una opinión en Pocitos')
    expect(residencialTitle(entry('Hogar Pocitos'))).toBe('Hogar Pocitos')
    expect(residencialDescription(full!, doc.editions)).toBe(
      'Bv. España 2488, Pocitos: habilitado por el MSP en la lista de junio de 2026. Teléfono, fotos, servicios, opiniones y mapa.'
    )
    const node = residencialBusinessNode(full!)
    expect(node).toMatchObject({ telephone: '27120590', geo: { latitude: -34.9 } })
    expect(JSON.stringify(node)).not.toMatch(/rating/i)
  })

  it('cuenta qué lista lo nombra, y que no está en la vigente', () => {
    const said = residencialListings(
      entry('Ex', { status: 'estuvo-habilitado', places: null, lastLicensed: '2026-01' }),
      doc.editions
    )
    expect(said.map(item => item.says)).toEqual([
      'No figura con este nombre y dirección. La última que lo nombró es la de enero de 2026',
      'Está',
    ])
  })

  it('una frase que nombra dos servicios sale una sola vez, con los dos', () => {
    const quote = 'Enfermeros las 24 horas'
    expect(
      residencialServiceQuotes([
        { key: 'enfermeria', quote },
        { key: 'jardin', quote: 'Espacios verdes' },
        { key: 'cuidado-24-horas', quote },
        { key: 'uno-que-ya-no-existe', quote },
      ])
    ).toEqual([
      { quote, labels: ['Enfermería', 'Atención las 24 horas'] },
      { quote: 'Espacios verdes', labels: ['Jardín o espacio al aire libre'] },
    ])
  })

  it('los servicios son los mismos que lee el job', () => {
    expect(Object.keys(RESIDENCIAL_SERVICES)).toEqual(SITE_SERVICES.map(([key]) => key))
    expect(RESIDENCIAL_FEATURE_KEYS).toHaveLength(SITE_SERVICES.length + 3)
  })
})

it('compartir la búsqueda, una zona o una ficha lleva lo que se está viendo', () => {
  const view = 'departamento=Montevideo&tiene=fotos&vista=mapa'
  for (const path of [RESIDENCIALES_PATH, `${RESIDENCIALES_PATH}/montevideo`])
    expect(normalizeSharePath(`${path}?${view}&lat=-34.9`)).toBe(`${path}?${view}`)
  const home = residencialPath(entries[0]!)
  expect(normalizeSharePath(home)).toBe(home)
})
