// El directorio de negocios: qué entra en cada zona, los filtros con sus conteos, qué precios se pueden
// comparar y lo que las páginas dicen de sí mismas.
import { describe, expect, it } from 'vitest'
import { INE_DISPLAY_NAMES } from '../../../classes/propertyzones/names'
import {
  NEGOCIOS_COUNTRY,
  NEGOCIOS_FILTERS,
  NEGOCIOS_PATH,
  NEGOCIOS_PER_PAGE,
  NEGOCIO_ZONES,
  type NegocioEntry,
  type NegocioPrice,
  type NegociosSnapshot,
  negocioAmount,
  negocioBusinessNode,
  negocioCard,
  negocioDescription,
  negocioFicha,
  negocioIndexable,
  negocioMapsUrl,
  negocioPath,
  negocioPin,
  negocioPlace,
  negocioServiceQuotes,
  negocioTitle,
  negocioZone,
  negocioZoneLabel,
  negocioZoneOf,
  negociosChips,
  negociosDepartment,
  negociosFilterKeys,
  negociosGroupRows,
  negociosHub,
  negociosIndexedZones,
  negociosList,
  negocioPhotoPath,
  negociosMap,
  negociosNormalizeQuery,
  negociosPriceRows,
  negociosQueryParams,
  negociosQueryWithout,
  negociosRubroPath,
  negociosZoneDescription,
  negociosZonePath,
  negociosZoneTitle,
} from '../../utils/negocios'
import { negocioListingMark, negocioQuickView } from '../../utils/negociosQuickView'
import { NEGOCIOS_HUB_FAQ, NEGOCIOS_SOURCES, negociosFaq } from '../../utils/negociosContent'
import { NEGOCIO_RUBROS, negocioRubro } from '../../utils/negociosRubros'
import { isSpanishOnlyRoute } from '../../utils/localizedRoutes'
import { pageTitle } from '../../utils/pageSeo'
import { searchLandingDirectory } from '../../utils/searchLandings/core'

const dentistas = negocioRubro('dentistas')!
const zone = (slug: string) => negocioZone(slug)!

function entry(name: string, patch: Partial<NegocioEntry> = {}): NegocioEntry {
  return {
    placeId: `place-${name}`,
    slug: name.toLowerCase().replace(/ /g, '-'),
    name,
    address: 'Bv. España 2488',
    locality: 'Montevideo',
    department: 'Montevideo',
    barrio: 'Pocitos',
    lat: -34.9,
    lng: -56.15,
    rating: null,
    reviews: 0,
    closedForNow: false,
    website: null,
    instagram: null,
    facebook: null,
    hours: null,
    services: [],
    prices: [],
    siteReadAt: null,
    seenAt: '2026-12-27',
    ...patch,
  }
}
const price = (service: string, amount: number, patch: Partial<NegocioPrice> = {}) => ({
  service,
  label: service,
  amount,
  currency: 'UYU' as const,
  kind: 'precio' as const,
  quote: `${service} $ ${amount}`,
  url: 'https://uno.com.uy/precios',
  ...patch,
})
const said = (key: string) => ({ key, from: 'sitio' as const, quote: `Hacemos ${key}` })
const hours = (patch = {}) => ({
  open24: false,
  saturday: false,
  sunday: false,
  late: false,
  readAt: '2026-12-27',
  ...patch,
})

const entries = [
  entry('Una opinion', {
    rating: 5,
    reviews: 1,
    services: [said('limpieza'), said('implante')],
    hours: hours({ saturday: true }),
  }),
  entry('Muy opinada', {
    lat: -34.91,
    rating: 4.8,
    reviews: 200,
    website: 'https://www.muy.com.uy',
    services: [{ key: 'urgencias', from: 'nombre', quote: null }],
    prices: [price('limpieza', 1500), price('limpieza', 2500), price('consulta', 0)],
    hours: hours({ saturday: true, sunday: true }),
  }),
  entry('Cerrada', {
    lat: -34.901,
    rating: 5,
    reviews: 500,
    closedForNow: true,
    barrio: 'Prado, Nueva Savona',
    prices: [
      price('limpieza', 1200, { kind: 'desde' }),
      price('implante', 900, { currency: 'USD' }),
    ],
  }),
  entry('Costa', {
    lat: -34.82,
    lng: -55.95,
    department: 'Canelones',
    locality: 'Ciudad de la Costa',
    barrio: null,
    prices: [price('limpieza', 990, { kind: 'promo' }), price('limpieza', 1800)],
  }),
  entry('La Paz de Colonia', {
    department: 'Colonia',
    locality: 'La Paz',
    barrio: null,
    lat: -34.3,
    lng: -57.3,
  }),
]
const doc: NegociosSnapshot = {
  key: 'dentistas',
  generatedAt: '2026-12-27T10:00:00Z',
  sweptAt: '2026-12-27',
  entries,
}
const search = (raw: Record<string, unknown> = {}, slug?: string) => {
  const where = slug ? zone(slug) : null
  return negociosList(doc, dentistas, where, negociosNormalizeQuery(dentistas, where, raw))
}
const names = (raw?: Record<string, unknown>, slug?: string) =>
  search(raw, slug).items.map(item => item.name)

describe('las zonas', () => {
  it('son una lista cerrada, sin repetir y sin «local»', () => {
    const slugs = NEGOCIO_ZONES.map(item => item.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    expect(NEGOCIO_ZONES.filter(item => item.kind === 'departamento')).toHaveLength(19)
    expect(slugs).not.toContain('local')
    for (const slug of slugs) expect(slug).toMatch(/^[a-z]+(-[a-z]+)*$/)
    expect(negocioZone('local')).toBeNull()
    expect(negocioZone(undefined)).toBeNull()
  })

  it('cada barrio abarca nombres que el INE usa', () => {
    const known = Object.values(INE_DISPLAY_NAMES)
    for (const item of NEGOCIO_ZONES.filter(({ kind }) => kind === 'barrio'))
      for (const name of item.covers) expect(known, item.slug).toContain(name)
  })

  it('un homónimo de otro departamento no entra', () => {
    expect(names({}, 'la-paz')).toEqual([])
    expect(names({}, 'ciudad-de-la-costa')).toEqual(['Costa'])
    expect(names({}, 'prado')).toEqual(['Cerrada'])
    expect(names({}, 'colonia')).toEqual(['La Paz de Colonia'])
    expect(negocioZoneOf(entries[0]!)?.slug).toBe('pocitos')
    expect(negocioZoneOf(entries[4]!)?.slug).toBe('colonia')
    expect(negocioZoneLabel(zone('prado'))).toBe('Prado')
  })
})

describe('la búsqueda', () => {
  it('va y vuelve de la URL sin lo que ya es el valor por defecto', () => {
    const query = negociosNormalizeQuery(dentistas, null, {
      q: '  bv   españa ',
      departamento: 'montevideo,atlantis',
      servicio: 'limpieza,inventado',
      abre: 'sabado',
      orden: 'cualquiera',
      vista: 'mapa',
      pagina: '2',
    })
    expect(negociosQueryParams(query)).toEqual({
      q: 'bv españa',
      departamento: 'montevideo',
      servicio: 'limpieza',
      abre: 'sabado',
      vista: 'mapa',
      pagina: '2',
    })
    expect(negociosQueryParams(negociosQueryWithout(query, ['q', 'servicio', 'abre']))).toEqual({
      departamento: 'montevideo',
      vista: 'mapa',
    })
  })

  it('en una zona no se vuelve a elegir el lugar', () => {
    expect(negociosFilterKeys(dentistas, null)).toEqual(
      NEGOCIOS_FILTERS.map(filter => filter.key).filter(key => key !== 'marca')
    )
    expect(negociosFilterKeys(dentistas, zone('canelones'))).not.toContain('departamento')
    expect(negociosFilterKeys(dentistas, zone('canelones'))).toContain('lugar')
    expect(negociosFilterKeys(dentistas, zone('pocitos'))).not.toContain('lugar')
    const query = (raw: object, slug?: string) =>
      negociosNormalizeQuery(dentistas, slug ? zone(slug) : null, { ...raw })
    expect(negociosDepartment(zone('pocitos'), query({}, 'pocitos'))).toBe('Montevideo')
    expect(negociosDepartment(null, query({ departamento: 'salto' }))).toBe('Salto')
    expect(negociosDepartment(null, query({ departamento: 'salto,rivera' }))).toBeNull()
  })

  it('un 5 con una sola opinión no le gana a un 4,8 con doscientas, y lo cerrado va al final', () => {
    expect(names({}, 'montevideo')).toEqual(['Muy opinada', 'Una opinion', 'Cerrada'])
    expect(names({ orden: 'nombre' }, 'montevideo')).toEqual([
      'Muy opinada',
      'Una opinion',
      'Cerrada',
    ])
    expect(names({ orden: 'opiniones' }, 'pocitos')).toEqual(['Muy opinada', 'Una opinion'])
  })

  it('los servicios y los horarios se suman: tienen que estar todos', () => {
    // Publicar el precio de una limpieza también dice que la hace.
    expect(names({ servicio: 'limpieza' })).toHaveLength(4)
    expect(names({ servicio: 'limpieza,implante' })).toEqual(['Una opinion', 'Cerrada'])
    expect(names({ abre: 'sabado,domingo' })).toEqual(['Muy opinada'])
    expect(names({ tiene: 'web,precios,opiniones' })).toEqual(['Muy opinada'])
    const { facets } = search({ servicio: 'limpieza' })
    expect(facets.servicio.map(option => [option.value, option.count])).toEqual([
      ['consulta', 1],
      ['urgencias', 1],
      ['limpieza', 4],
      ['implante', 2],
    ])
  })

  it('los chips nombran lo elegido', () => {
    const query = negociosNormalizeQuery(dentistas, null, {
      servicio: 'implante,limpieza',
      lugar: 'pocitos',
    })
    const { facets } = negociosList(doc, dentistas, null, query)
    expect(
      negociosChips(dentistas, query, facets)
        .map(chip => chip.label)
        .sort()
    ).toEqual(['Limpieza + Implantes', 'Pocitos'])
  })

  it('busca por nombre, calle y barrio, sin acentos', () => {
    expect(names({ q: 'espana opinada' })).toEqual(['Muy opinada'])
    expect(names({ q: 'nueva savona' })).toEqual(['Cerrada'])
  })

  it('una página que no existe muestra la última', () => {
    const many = {
      ...doc,
      entries: Array.from({ length: NEGOCIOS_PER_PAGE + 2 }, (_, index) => entry(`N ${index}`)),
    }
    const query = negociosNormalizeQuery(dentistas, null, { pagina: '9' })
    const list = negociosList(many, dentistas, null, query)
    expect([list.page, list.items.length]).toEqual([2, 2])
  })

  it('sin documento la forma es la misma y lo dice', () => {
    const list = negociosList(null, dentistas, null, negociosNormalizeQuery(dentistas, null, {}))
    expect(list).toMatchObject({ items: [], matched: 0, unavailable: true, sweptAt: null })
    expect(list.summary).toMatchObject({ total: 0, prices: [], groups: [] })
  })
})

describe('lo que resume la página', () => {
  it('compara precios sólo con tres negocios o más, sin promociones y sin mezclar monedas', () => {
    const { summary } = search({ q: 'nada de nada' })
    expect(summary).toMatchObject({ total: 5, withPrices: 3, withServices: 4 })
    expect(summary.prices).toEqual([
      {
        service: 'limpieza',
        label: 'Limpieza',
        currency: 'UYU',
        total: 3,
        low: 1200,
        high: 2500,
      },
    ])
    expect(search({}, 'montevideo').summary.prices).toEqual([])
  })

  it('las sucursales de una cadena cuentan una vez entre los que publican', () => {
    const chain = [1, 2, 3].map(branch =>
      entry(`Sucursal ${branch}`, {
        website: `https://www.cadena.uy/${branch}`,
        prices: [price('limpieza', 1000)],
      })
    )
    expect(negociosPriceRows(chain, dentistas)).toEqual([])
    const [row] = negociosPriceRows([...doc.entries, ...chain], dentistas)
    expect(row).toMatchObject({ service: 'limpieza', total: 4, low: 1000 })
  })

  it('un rubro que no publica precios no arma la tabla', () => {
    const farmacias = negocioRubro('farmacias')!
    const query = negociosNormalizeQuery(farmacias, null, {})
    expect(negociosList(doc, farmacias, null, query).summary.prices).toEqual([])
  })

  it('los lugares enlazan su página si la tienen, y si no la lista filtrada', () => {
    const rows = negociosGroupRows(search().summary.groups, dentistas, null)
    expect(rows[0]).toMatchObject({
      href: `${NEGOCIOS_PATH}/dentistas/montevideo`,
      label: 'Montevideo',
      meta: '3 dentistas',
    })
    expect(rows[1]!.meta).toBe('1 dentista')
    const barrios = negociosGroupRows(
      search({}, 'colonia').summary.groups,
      dentistas,
      zone('colonia')
    )
    expect(barrios.map(row => row.href)).toEqual([
      `${NEGOCIOS_PATH}/dentistas/colonia?lugar=la-paz#lista`,
    ])
  })

  it('la portada cuenta cada rubro y dice si no pudo leer ninguno', () => {
    const [first, second] = NEGOCIO_RUBROS
    const hub = negociosHub([first!, second!], [doc, null])
    expect(hub.unavailable).toBe(false)
    expect(hub.rubros).toEqual([
      { key: 'dentistas', total: 5, sweptAt: '2026-12-27', departments: 3 },
      { key: 'ferreterias', total: 0, sweptAt: null, departments: 0 },
    ])
    expect(negociosHub([first!], [null]).unavailable).toBe(true)
    // El que está en dos rubros cuenta una vez.
    expect(negociosHub([first!, second!], [doc, doc]).total).toBe(hub.total)
    expect(hub.total).toBe(5)
  })
})

describe('la tarjeta y el mapa', () => {
  it('lo que falta no viaja', () => {
    expect(Object.keys(negocioCard(entries[4]!, doc)).sort()).toEqual(
      ['address', 'id', 'lat', 'lng', 'name', 'place', 'placeId'].sort()
    )
    const { items, total } = negociosMap(
      doc,
      dentistas,
      null,
      negociosNormalizeQuery(dentistas, null, {})
    )
    expect([items.length, total]).toEqual([5, 5])
    // Las frases quedan en la ficha: con mil puntos pesarían más que el mapa.
    expect(JSON.stringify(items)).not.toContain('quote')
    expect(negocioPin(dentistas)(items[0]!)).toMatchObject({ id: items[0]!.id, lat: items[0]!.lat })
  })

  it('aclara en la tarjeta y la vista rápida cuándo la marca sólo ofrece chapa y pintura', () => {
    const source = { url: 'https://example.org', seenAt: '2026-12-31' }
    const shop = entry('Taller', {
      official: [
        { ...source, brand: 'suzuki', name: 'Suzuki', work: 'chapa' },
        { ...source, brand: 'fiat', name: 'Fiat', work: 'ambos' },
      ],
    })
    const card = negocioCard(shop, doc)
    expect(card.official).toEqual([
      { brand: 'suzuki', name: 'Suzuki (sólo chapa y pintura)', work: 'chapa' },
      { brand: 'fiat', name: 'Fiat', work: 'ambos' },
    ])
    expect(shop.official![0]!.name).toBe('Suzuki')
    expect(JSON.stringify(negocioQuickView(dentistas, card))).toContain(
      'Suzuki (sólo chapa y pintura)'
    )
  })

  it('primero los servicios que se buscaron, y después todos los demás', () => {
    const keys = ['consulta', 'limpieza', 'conducto', 'corona', 'implante', 'placa']
    const card = negocioCard(entry('Todo', { services: keys.map(said) }), doc, ['placa'])
    expect(card.services).toEqual(['placa', ...keys.slice(0, -1)])
  })

  it('dice si tiene foto y WhatsApp, y se filtra por WhatsApp', () => {
    const own = entry('Con todo', { photo: true, whatsapp: true })
    expect(negocioCard(own, doc)).toMatchObject({ photo: true, whatsapp: true })
    expect(negocioPhotoPath(dentistas, own.slug)).toBe(
      `/api/negocios/dentistas/foto/${own.slug}.jpg`
    )
    const query = negociosNormalizeQuery(dentistas, null, { tiene: 'whatsapp' })
    const both = { ...doc, entries: [entry('Sin nada'), own] }
    expect(negociosList(both, dentistas, null, query).items.map(({ name }) => name)).toEqual([
      'Con todo',
    ])
  })

  it('la vista rápida pone el puntaje donde un aviso pone el precio, y calla lo que no sabe', () => {
    const own = entry('Clínica', {
      rating: 4.9,
      reviews: 1240,
      photo: true,
      whatsapp: true,
      services: [said('placa')],
    })
    const view = negocioQuickView(dentistas, negocioCard(own, doc))
    expect(view).toMatchObject({
      noun: 'business',
      price: '★ 4,9',
      priceLabel: '1.240 opiniones en Google Maps',
      pictures: [negocioPhotoPath(dentistas, own.slug)],
      credits: [`Foto: ${own.name} en Google Maps`],
      detailTo: `/negocios-uruguay/dentistas/local/${own.slug}`,
      downloadable: false,
    })
    expect(view.facts.map(({ label }) => label)).toContain('WhatsApp')
    const bare = negocioQuickView(
      dentistas,
      negocioCard(entry('Nada', { rating: null, reviews: 0 }), doc)
    )
    expect(bare).toMatchObject({ price: 'Sin opiniones', pictures: [], credits: [], notices: [] })
    expect(bare.priceLabel).toBeUndefined()
    expect(bare.facts.map(({ label }) => label)).not.toContain('WhatsApp')
    // La tarjeta de compartir y los guardados se dibujan fuera de la página: dirección entera.
    expect(negocioListingMark(dentistas, negocioCard(own, doc)).picture).toMatch(/^https:/)
  })

  it('dice qué destacan las opiniones y si cobra menos, y se puede filtrar por eso', () => {
    const opinions = {
      readAt: '2026-12-27',
      read: 5,
      topics: [
        { key: 'trato', good: 4, bad: 0 },
        { key: 'explican', good: 2, bad: 0 },
        { key: 'dolor', good: 2, bad: 0 },
        { key: 'precio', good: 1, bad: 0 },
        { key: 'rapidez', good: 0, bad: 2 },
      ],
    }
    const praised = entry('Elogiada', { rating: 4.9, reviews: 80, opinions })
    const all = { ...doc, entries: [...entries, praised] }
    const card = negocioCard(praised, all)
    expect(card.praise).toEqual(['precio', 'dolor', 'explican'])
    expect(card.complaints).toEqual(['rapidez'])
    const query = negociosNormalizeQuery(dentistas, null, { opinan: 'trato,inventado' })
    expect(query.opinan).toBe('trato')
    expect(negociosList(all, dentistas, null, query).items.map(item => item.name)).toEqual([
      'Elogiada',
    ])
  })

  it('escribe los montos en su moneda', () => {
    expect(negocioAmount({ amount: 0, currency: 'UYU' })).toBe('Sin costo')
    expect(negocioAmount({ amount: 1500, currency: 'UYU' })).toMatch(/^\$\s?1\.500$/)
    expect(negocioAmount({ amount: 900, currency: 'USD' })).toMatch(/^US\$\s?900$/)
  })
})

describe('la ficha', () => {
  it('compara sus precios con los que publican los demás del país', () => {
    const { entry: own, ranges, card } = negocioFicha(doc, 'muy-opinada')!
    expect(card.id).toBe('muy-opinada')
    // El 2.500 se compara con lo mismo que el 1.500, y una consulta gratis con nada.
    const cleanings = { low: 1200, high: 1800, total: 3 }
    expect(own.prices.map(({ service }) => service)).toEqual(['limpieza', 'limpieza', 'consulta'])
    expect(ranges).toEqual([cleanings, cleanings, null])
    expect(negocioFicha(doc, 'una-opinion')!.ranges).toEqual([])
  })

  it('trae los más cercanos del mismo rubro, sin ella ni los cerrados', () => {
    const ficha = negocioFicha(doc, 'una-opinion')!
    expect(ficha.nearby.map(near => near.entry.name)).toEqual([
      'Muy opinada',
      'Costa',
      'La Paz de Colonia',
    ])
    expect(negocioFicha(doc, 'nadie')).toBeNull()
  })

  it('se indexa sólo si su propio sitio dice algo', () => {
    expect(negocioIndexable(entries[0]!)).toBe(true)
    expect(negocioIndexable(entries[4]!)).toBe(false)
    expect(negocioIndexable(entries[2]!)).toBe(false)
    const byName = entry('Urgencias', {
      services: [{ key: 'urgencias', from: 'nombre', quote: null }],
    })
    expect(negocioIndexable(byName)).toBe(false)
  })

  it('una zona va al sitemap con cuatro negocios o más', () => {
    const many = (total: number) => ({
      ...doc,
      entries: Array.from({ length: total }, (_, index) => entry(`Pocitos ${index}`)),
    })
    expect(negociosIndexedZones(many(3))).toEqual([])
    expect(negociosIndexedZones(many(4)).map(({ slug }) => slug)).toEqual(['montevideo', 'pocitos'])
  })

  it('la portada va en todos los idiomas; lo de adentro, sólo en español', () => {
    expect(isSpanishOnlyRoute(NEGOCIOS_PATH)).toBe(false)
    const list = negociosZonePath(dentistas, zone('pocitos'))
    const ficha = negocioPath(dentistas, 'uno')
    for (const path of [negociosRubroPath(dentistas), list, ficha])
      expect(isSpanishOnlyRoute(path), path).toBe(true)
    expect(searchLandingDirectory(list)).toBe(NEGOCIOS_PATH)
    expect(searchLandingDirectory(ficha)).toBe(ficha)
  })

  it('una frase que nombra dos servicios sale una vez', () => {
    const quote = 'Limpiezas e implantes'
    const services = ['limpieza', 'implante'].map(key => ({ ...said(key), quote }))
    expect(
      negocioServiceQuotes(dentistas, [
        ...services,
        { key: 'urgencias', from: 'nombre', quote: null },
      ])
    ).toEqual([
      { quote, labels: ['Limpieza', 'Implantes'] },
      { quote: null, labels: ['Urgencias'] },
    ])
  })

  it('el JSON-LD no lleva el puntaje de Google', () => {
    const node = negocioBusinessNode(dentistas, entries[1]!)
    expect(node['@type']).toBe('Dentist')
    expect(JSON.stringify(node)).not.toMatch(/rating|review/i)
    expect(negocioMapsUrl(entries[1]!)).toContain('query_place_id=place-Muy+opinada')
    expect(negocioPlace(entries[2]!)).toBe('Prado / Nueva Savona, Montevideo')
  })
})

describe('lo que Google muestra de cada página', () => {
  const fits = (title: string, description: string, where: string) => {
    expect(pageTitle(title).length, where).toBeLessThanOrEqual(60)
    expect(description.length, where).toBeGreaterThanOrEqual(70)
    expect(description.length, where).toBeLessThanOrEqual(155)
  }

  it.each(NEGOCIO_RUBROS.map(rubro => [rubro.key, rubro] as const))('%s', (key, rubro) => {
    for (const item of [NEGOCIOS_COUNTRY, ...NEGOCIO_ZONES])
      for (const total of [0, 1, 1200])
        fits(
          negociosZoneTitle(rubro, item),
          negociosZoneDescription(rubro, item, total),
          `${key} ${item.name}`
        )
  })

  it('una ficha con el nombre y la dirección largos', () => {
    const long = entry('Clínica de Odontología Integral y Estética Dental del Doctor Pérez', {
      address: 'Avenida 18 de Julio 1234 esquina Doctor Javier Barrios Amorín, apartamento 501',
    })
    expect(negocioDescription(dentistas, long).length).toBeLessThanOrEqual(155)
    fits(negocioTitle(entries[0]!), negocioDescription(dentistas, entries[0]!), 'corta')
  })

  it('las preguntas y las fuentes no se repiten', () => {
    for (const items of [NEGOCIOS_HUB_FAQ, ...NEGOCIO_RUBROS.map(negociosFaq)])
      expect(new Set(items.map(item => item.id)).size).toBe(items.length)
    for (const source of NEGOCIOS_SOURCES) expect(source.url).toMatch(/^https:\/\//)
  })
})
