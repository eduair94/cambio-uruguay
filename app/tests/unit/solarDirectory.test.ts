import { describe, expect, it } from 'vitest'
import { contactHref } from '../../utils/contactHref'
import { EMPRENDIMIENTO_DEPARTAMENTOS } from '../../utils/emprendimientos'
import {
  SOLAR_AUDIENCES,
  SOLAR_COMPANIES,
  SOLAR_DEFAULT_STATE,
  SOLAR_KITS,
  SOLAR_REVIEWED,
  SOLAR_SERVICES,
  SOLAR_SYSTEMS,
  type SolarState,
  solarBandReference,
  solarCheapestInstalled,
  solarFacetCounts,
  solarListingText,
  solarPlaceReason,
  solarQueryFromState,
  solarResults,
  solarStateFromQuery,
  solarSystemPrice,
} from '../../utils/solarDirectory'
import { solarUsdRange } from '../../utils/solarFormat'

const state = (over: Partial<SolarState> = {}): SolarState => ({ ...SOLAR_DEFAULT_STATE, ...over })
const names = (over: Partial<SolarState>) => solarResults(state(over)).companies.map(c => c.id)
const company = (id: string) => SOLAR_COMPANIES.find(item => item.id === id)!

describe('los datos del directorio solar', () => {
  const departments = EMPRENDIMIENTO_DEPARTAMENTOS.map(item => item.label)

  it('cada empresa tiene id único, fuente y fecha', () => {
    expect(new Set(SOLAR_COMPANIES.map(item => item.id)).size).toBe(SOLAR_COMPANIES.length)
    for (const item of SOLAR_COMPANIES) {
      expect(item.sources.length, item.id).toBeGreaterThan(0)
      for (const url of [item.website, ...item.sources])
        expect(url, item.id).toMatch(/^https?:\/\//)
      expect(item.checkedAt, item.id).toBe(SOLAR_REVIEWED)
      expect(item.does.length, item.id).toBeGreaterThan(0)
    }
  })

  it('usa sólo departamentos, servicios y públicos que la página conoce', () => {
    const services = SOLAR_SERVICES.map(item => item.id as string)
    const audiences = SOLAR_AUDIENCES.map(item => item.id as string)
    for (const item of SOLAR_COMPANIES) {
      for (const place of [...item.covers, ...item.works, ...(item.base ? [item.base] : [])])
        expect(departments, `${item.id}: ${place}`).toContain(place)
      for (const service of item.does) expect(services, item.id).toContain(service)
      for (const audience of item.serves) expect(audiences, item.id).toContain(audience)
    }
  })

  it('todo contacto publicado es un enlace válido', () => {
    for (const item of SOLAR_COMPANIES)
      for (const contact of item.contacts)
        expect(contactHref(contact), `${item.id}: ${contact.value}`).toBeTruthy()
  })

  it('no publica los contactos que el relevamiento marcó sin confirmar', () => {
    for (const id of ['solco', 'ingenius', 'renovables-del-este'])
      expect(company(id).contacts, id).toEqual([])
    expect(company('kpn-energy')).toBeUndefined()
  })

  it('un listado guarda apariciones, nunca ausencias, y no nombra a la persona registrada', () => {
    for (const item of SOLAR_COMPANIES)
      for (const listing of item.listed) {
        const text = solarListingText(listing)
        expect(text, item.id).not.toMatch(/\bno (?:figura|está|aparece)/i)
        if (listing.registry === 'ute' && !listing.as)
          expect(text, item.id).toContain('el correo de la empresa')
      }
  })

  it('cada precio tiene fuente, fecha, moneda y un vendedor conocido', () => {
    for (const row of [...SOLAR_SYSTEMS, ...SOLAR_KITS]) {
      expect(row.url, row.id).toMatch(/^https:\/\//)
      expect(row.checkedAt, row.id).toBe(SOLAR_REVIEWED)
      expect(row.currency, row.id).toBe('USD')
      if (row.companyId) expect(company(row.companyId).publishesPrices, row.id).toBe(true)
    }
  })
})

describe('el rango de USD por kWp', () => {
  it('sale sólo de sistemas instalados de 3 a 6 kWp', () => {
    const band = solarBandReference()!
    expect(band).toEqual({ min: 1264, max: 2440, n: 7, sellers: 5, withVat: 3 })
    for (const system of SOLAR_SYSTEMS) {
      if (system.band3to6) expect(system.installed, system.id).toBe(true)
      // Un precio por kWp fuera del tramo se leería como comparable, y no lo es.
      else expect(system.usdPerKwp, system.id).toBeNull()
    }
  })

  it('no existe sin datos', () => {
    expect(solarBandReference([])).toBeNull()
  })

  it('un «desde» se dice y un precio único no se repite como rango', () => {
    expect(solarSystemPrice(SOLAR_SYSTEMS.find(s => s.id === 'as-72kwp')!)).toBe(
      'Desde USD\u00A07.200'
    )
    expect(solarUsdRange(1000, 1000)).toBe('USD\u00A01.000')
    expect(solarUsdRange(8000, 10000)).toBe('USD\u00A08.000 a 10.000')
  })

  it('el precio a la vista de una empresa es de un sistema instalado, nunca de un kit', () => {
    expect(solarCheapestInstalled('tgc-trisol')?.id).toBe('tgc-3kw')
    expect(solarCheapestInstalled('nexolar')).toBeNull()
  })
})

describe('los filtros', () => {
  it('sin filtros muestra todas, con las que publican precios primero', () => {
    const { companies, withoutCoverage } = solarResults(state())
    expect(companies).toHaveLength(SOLAR_COMPANIES.length)
    expect(withoutCoverage).toBe(0)
    const publishes = companies.map(item => item.publishesPrices)
    expect(publishes.lastIndexOf(true)).toBeLessThan(publishes.indexOf(false))
    // Quien vino a contratar la obra ve antes a las que publican una instalada.
    const installed = companies.map(item => solarCheapestInstalled(item.id) !== null)
    expect(installed[0]).toBe(true)
    expect(installed.lastIndexOf(true)).toBeLessThan(installed.indexOf(false))
  })

  it('un departamento trae a las de ahí primero y a las de todo el país después', () => {
    const ids = names({ departamento: 'salto' })
    expect(ids.slice(0, 2).sort()).toEqual(['renovables-del-norte', 'salto-instalaciones'])
    expect(ids).toContain('electrosol')
    expect(ids).not.toContain('tgc-trisol')
    expect(solarPlaceReason(company('renovables-del-sur'), 'salto')).toBe('obra')
    expect(solarPlaceReason(company('electrosol'), 'salto')).toBe('pais')
  })

  it('cuenta aparte las que no publican hasta dónde trabajan', () => {
    const { companies, withoutCoverage } = solarResults(state({ departamento: 'artigas' }))
    expect(withoutCoverage).toBeGreaterThan(0)
    expect(companies.length + withoutCoverage).toBeLessThan(SOLAR_COMPANIES.length)
    expect(companies.every(item => item.nationwide)).toBe(true)
  })

  it('dentro de un filtro alcanza con una opción; entre filtros se cumplen todos', () => {
    const pump = names({ hace: 'bombeo' })
    const either = names({ hace: 'bombeo,cargadores' })
    expect(either.length).toBeGreaterThan(pump.length)
    for (const id of names({ hace: 'bombeo', para: 'agro' })) {
      expect(company(id).does).toContain('bombeo')
      expect(company(id).serves).toContain('agro')
    }
  })

  it('precios, financiación y tipo', () => {
    expect(names({ precios: true })).toHaveLength(9)
    expect(names({ financiacion: true })).toHaveLength(7)
    expect(names({ tipo: 'equipos' })).toHaveLength(5)
  })

  it('busca por marca y sin acentos', () => {
    expect(names({ q: 'solaredge' })).toEqual(['enerlux'])
    expect(names({ q: 'PAYSANDU' })).toContain('ses')
  })

  it('el estado va y vuelve por la dirección, y lo inventado se descarta', () => {
    const chosen = state({ departamento: 'canelones,montevideo', precios: true, orden: 'nombre' })
    expect(solarStateFromQuery(solarQueryFromState(chosen))).toEqual(chosen)
    expect(solarQueryFromState(state())).toEqual({})
    expect(solarStateFromQuery({ hace: 'x,baterias', tipo: 'nada', orden: 'z' })).toEqual(
      state({ hace: 'baterias' })
    )
  })

  it('cada opción dice cuántas empresas tiene', () => {
    const facets = solarFacetCounts()
    expect(facets.tipo[0]).toEqual({
      value: 'instaladora',
      label: 'Instala',
      title: 'Instala (29)',
    })
    const artigas = facets.departamento.find(item => item.value === 'artigas')!
    expect(artigas.title).toBe(`Artigas (${names({ departamento: 'artigas' }).length})`)
  })
})
