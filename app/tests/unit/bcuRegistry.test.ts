import { describe, expect, it } from 'vitest'
import {
  emptyRegistry,
  filterRegistry,
  formatRegistryDay,
  hasRegistryData,
  isRegistryResponse,
  registryDepartments,
  registryDisplayName,
  registryEventDetail,
  registryMapPoints,
  registryWebsiteUrl,
  sortRegistry,
  sortRegistryEvents,
  type RegistryBranch,
  type RegistryInstitution,
  type RegistryResponse,
} from '../../utils/bcuRegistry'

const branch = (over: Partial<RegistryBranch> = {}): RegistryBranch => ({
  n: '1',
  name: 'Casa central',
  address: '18 de Julio 1000',
  locality: 'MONTEVIDEO',
  department: 'MONTEVIDEO',
  phone: '2900 0000',
  hours: 'L a V 10 a 18',
  notes: '',
  status: 'active',
  firstSeenAt: '2026-12-11T09:00:00.000Z',
  closedSeenAt: null,
  lat: null,
  lng: null,
  ...over,
})

const institution = (over: Partial<RegistryInstitution> = {}): RegistryInstitution => ({
  nroinst: '100',
  category: 'casa',
  name: 'CAMBIO EJEMPLO S.A.',
  razonSocial: 'CAMBIO EJEMPLO S.A.',
  nombreFantasia: '',
  address: '18 de Julio 1000',
  phone: '2900 0000',
  website: '',
  email: '',
  status: 'active',
  firstSeenAt: '2026-12-11T09:00:00.000Z',
  removedAt: null,
  bcuUrl: 'https://www.bcu.gub.uy/x?nroinst=100',
  origin: null,
  hasRates: false,
  research: null,
  branches: [branch()],
  ...over,
})

const registry = (institutions: RegistryInstitution[]): RegistryResponse => ({
  updatedAt: '2026-12-11T09:00:00.000Z',
  baselineAt: '2026-12-11T09:00:00.000Z',
  counts: { active: 2, tracked: 1, withRates: 1, untracked: 1, removed: 0, branchesActive: 2 },
  institutions,
  events: [],
})

describe('bcuRegistry: forma de la respuesta', () => {
  it('acepta la respuesta del API y la vacía', () => {
    expect(isRegistryResponse(registry([institution()]))).toBe(true)
    expect(isRegistryResponse(emptyRegistry())).toBe(true)
  })

  it('rechaza una respuesta a medias', () => {
    expect(isRegistryResponse(null)).toBe(false)
    expect(isRegistryResponse({ updatedAt: null })).toBe(false)
    const sinConteo = { ...registry([]), counts: { active: 1 } }
    expect(isRegistryResponse(sinConteo)).toBe(false)
    const sinSucursales = registry([{ ...institution(), branches: undefined as never }])
    expect(isRegistryResponse(sinSucursales)).toBe(false)
  })

  it('sin lectura no hay datos que publicar', () => {
    expect(hasRegistryData(emptyRegistry())).toBe(false)
    expect(hasRegistryData({ ...registry([]) })).toBe(false)
    expect(hasRegistryData(registry([institution()]))).toBe(true)
  })
})

describe('bcuRegistry: filtros', () => {
  const casa = institution({ nroinst: '1', name: 'ZETA CAMBIO', hasRates: true, origin: 'zeta' })
  const esf = institution({
    nroinst: '2',
    category: 'esf',
    name: 'ALFA SERVICIOS',
    branches: [branch({ department: 'SALTO', locality: 'SALTO', address: 'Uruguay 500' })],
  })
  const baja = institution({ nroinst: '3', name: 'BAJA', status: 'removed' })
  const all = [casa, esf, baja]
  const base = { category: 'all', rates: 'all', department: '', query: '' } as const

  it('nunca muestra a los dados de baja', () => {
    expect(filterRegistry(all, base).map(i => i.nroinst)).toEqual(['1', '2'])
  })

  it('filtra por tipo, cotización, departamento y texto', () => {
    expect(filterRegistry(all, { ...base, category: 'esf' }).map(i => i.nroinst)).toEqual(['2'])
    expect(filterRegistry(all, { ...base, rates: 'with' }).map(i => i.nroinst)).toEqual(['1'])
    expect(filterRegistry(all, { ...base, rates: 'without' }).map(i => i.nroinst)).toEqual(['2'])
    expect(filterRegistry(all, { ...base, department: 'Salto' }).map(i => i.nroinst)).toEqual(['2'])
    expect(filterRegistry(all, { ...base, query: 'uruguay 500' }).map(i => i.nroinst)).toEqual([
      '2',
    ])
  })

  it('una sucursal cerrada no cuenta para el departamento', () => {
    const cerrada = institution({
      branches: [branch({ department: 'ROCHA', status: 'closed' })],
    })
    expect(registryDepartments([cerrada])).toEqual([])
    expect(filterRegistry([cerrada], { ...base, department: 'Rocha' })).toEqual([])
  })

  it('ordena primero los que tienen cotización y después por nombre', () => {
    expect(sortRegistry([esf, casa]).map(i => i.nroinst)).toEqual(['1', '2'])
  })

  it('lista los departamentos con mayúscula inicial y sin repetir', () => {
    expect(registryDepartments([casa, esf])).toEqual(['Montevideo', 'Salto'])
  })
})

describe('bcuRegistry: lo que se muestra', () => {
  it('prefiere la marca averiguada y el nombre de fantasía al del BCU', () => {
    expect(registryDisplayName(institution())).toBe('CAMBIO EJEMPLO S.A.')
    expect(registryDisplayName(institution({ nombreFantasia: 'Ejemplo' }))).toBe('Ejemplo')
    const conMarca = institution({
      nombreFantasia: 'Ejemplo',
      research: {
        brand: 'Cambio Ejemplo',
        ratesSource: 'none',
        status: 'unknown',
        checkedAt: '2026-12-11',
      },
    })
    expect(registryDisplayName(conMarca)).toBe('Cambio Ejemplo')
  })

  it('arma la dirección web sólo si parece una', () => {
    expect(registryWebsiteUrl('www.ejemplo.com.uy')).toBe('https://www.ejemplo.com.uy')
    expect(registryWebsiteUrl('http://ejemplo.uy')).toBe('http://ejemplo.uy')
    expect(registryWebsiteUrl('no tiene')).toBe('')
    expect(registryWebsiteUrl('')).toBe('')
  })

  it('formatea el día en hora de Montevideo y un día suelto sin correrlo', () => {
    expect(formatRegistryDay('2026-12-11T02:00:00.000Z')).toBe('10/12/2026')
    expect(formatRegistryDay('2026-12-11')).toBe('11/12/2026')
    expect(formatRegistryDay(null)).toBe('')
    expect(formatRegistryDay('no es fecha')).toBe('')
  })

  it('cuenta cada cambio en una línea', () => {
    const at = '2026-12-12T09:00:00.000Z'
    const sucursal = {
      n: '2',
      name: 'Shopping',
      address: 'Av. Italia 1',
      locality: '',
      department: 'MONTEVIDEO',
    }
    expect(
      registryEventDetail({
        at,
        nroinst: '1',
        category: 'casa',
        name: 'X',
        type: 'branch_opened',
        branch: sucursal,
      })
    ).toBe('Shopping, Av. Italia 1, Montevideo')
    expect(
      registryEventDetail({
        at,
        nroinst: '1',
        category: 'casa',
        name: 'X',
        type: 'institution_changed',
        field: 'phone',
        from: '1',
        to: '2',
      })
    ).toBe('Cambió el teléfono: de «1» a «2».')
    expect(
      registryEventDetail({
        at,
        nroinst: '1',
        category: 'esf',
        name: 'X',
        type: 'institution_added',
      })
    ).toContain('empresas de servicios financieros')
  })

  it('ordena los cambios del más nuevo al más viejo', () => {
    const e = (at: string) => ({
      at,
      nroinst: '1',
      category: 'casa' as const,
      name: 'X',
      type: 'branch_closed' as const,
    })
    expect(sortRegistryEvents([e('2026-12-01'), e('2026-12-09')]).map(x => x.at)).toEqual([
      '2026-12-09',
      '2026-12-01',
    ])
  })
})

describe('bcuRegistry: puntos del mapa de los que no cotizan', () => {
  const research = (status: 'operating' | 'closed' | 'unknown' | 'not_retail') => ({
    ratesSource: 'none' as const,
    status,
    checkedAt: '2026-12-11',
  })

  it('dibuja las sucursales activas con punto de los habilitados sin origen', () => {
    const points = registryMapPoints(
      registry([
        institution({
          nombreFantasia: 'Cambio Ejemplo',
          branches: [
            branch({ n: '1', lat: -34.9, lng: -56.2, locality: 'MONTEVIDEO' }),
            branch({ n: '2', lat: null, lng: null }),
            branch({ n: '3', lat: -34.8, lng: -56.1, status: 'closed' }),
          ],
        }),
      ])
    )
    expect(points).toEqual([
      {
        network: 'bcu',
        id: 'bcu-100-1',
        nroinst: '100',
        name: 'Cambio Ejemplo',
        label: 'Cambio Ejemplo',
        address: '18 de Julio 1000',
        locality: 'Montevideo',
        dept: 'Montevideo',
        phone: '2900 0000',
        hours: 'L a V 10 a 18',
        lat: -34.9,
        lng: -56.2,
      },
    ])
  })

  it('deja afuera a los que el sitio ya cotiza, a los dados de baja y a los cerrados', () => {
    const withPoint = [branch({ lat: -34.9, lng: -56.2 })]
    const points = registryMapPoints(
      registry([
        institution({ nroinst: '1', origin: 'gales', hasRates: true, branches: withPoint }),
        institution({ nroinst: '2', status: 'removed', branches: withPoint }),
        institution({ nroinst: '3', research: research('closed'), branches: withPoint }),
        institution({ nroinst: '4', research: research('not_retail'), branches: withPoint }),
        institution({ nroinst: '5', research: research('unknown'), branches: withPoint }),
        institution({ nroinst: '6', research: research('operating'), branches: withPoint }),
      ])
    )
    expect(points.map(point => point.nroinst)).toEqual(['5', '6'])
  })

  it('sin lectura no hay puntos', () => {
    expect(registryMapPoints(null)).toEqual([])
    expect(registryMapPoints(emptyRegistry())).toEqual([])
  })
})
