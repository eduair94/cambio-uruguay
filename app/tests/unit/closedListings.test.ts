// Los avisos que ya no se ofrecen (docs/app/AVISOS_VENDIDOS.md): qué se afirma de cada uno, los filtros
// que sólo tienen esas páginas y cómo la consulta de un directorio pasa a leer las copias.
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import {
  closedClauses,
  closedSort,
  paceOf,
  rawForDirectory,
  scopedModel,
  withoutOnSale,
} from '../../server/utils/closedDirectory'
import { CLOSED_MATCH } from '../../server/utils/closedMatch'
import {
  CLOSED_RUBROS,
  closedDay,
  closedSinceLabel,
  closedStateLabel,
} from '../../utils/closedListings'
import {
  CLOSED_PAGES,
  closedLegacyTarget,
  closedPage,
  closedPageState,
} from '../../utils/closedPages'
import {
  REMOVED_CAR,
  REMOVED_COMPUTER,
  REMOVED_MOTO,
  REMOVED_SALE,
} from '../../utils/closedRemoved'
import {
  closedChoices,
  closedInfo,
  closedLinkWorks,
  closedPaceLine,
  closedScopeChips,
  closedScopeOf,
  closedScopeParams,
  closedTookLabel,
  type ClosedCell,
  type ClosedInfo,
} from '../../utils/closedScope'
import { closedQuickView } from '../../utils/closedQuickView'
import type { QuickViewModel } from '../../utils/directoryQuickView'
import { normalizeSharePath } from '../../utils/sharedLinks'

// Las consultas de alquileres y de ventas leen la cotización del día.
vi.mock('../../server/utils/propertySales', () => ({
  readPropertySalesMeta: async () => ({ value: { usdUyu: 40 }, stale: false }),
}))
vi.mock('../../server/models/RentalMeta', () => ({
  RentalMetaModel: { findOne: () => ({ select: () => ({ lean: async () => ({ usdUyu: 40 }) }) }) },
}))

const APP = fileURLToPath(new URL('../../', import.meta.url))
const read = (file: string) => readFileSync(APP + file, 'utf8')
const NOW = Date.parse('2026-12-26T12:00:00.000Z')
const info = (over: Partial<ClosedInfo> = {}): ClosedInfo => ({
  state: 'sold',
  since: '2026-12-20T15:00:00.000Z',
  days: 12,
  exact: true,
  ...over,
})

describe('qué se afirma de un aviso cerrado', () => {
  it('sólo dice vendido si lo dijo el aviso', () => {
    expect(closedStateLabel({ state: 'sold', rubro: 'autos' })).toBe('Vendido')
    expect(closedStateLabel({ state: 'sold', rubro: 'alquileres' })).toBe('Alquilado')
    for (const state of ['removed', 'unlisted'] as const)
      expect(closedStateLabel({ state, rubro: 'autos' })).toBe('Ya no está publicado')
  })
  it('el tiempo es «se vendió en» sólo si se vendió', () => {
    expect(closedTookLabel(info(), 'autos')).toBe('Se vendió en 12 días')
    expect(closedTookLabel(info({ days: 1 }), 'alquileres')).toBe('Se alquiló en 1 día')
    for (const state of ['reserved', 'paused', 'removed', 'unlisted'] as const)
      expect(closedTookLabel(info({ state }), 'autos')).toBe('Estuvo publicado 12 días')
  })
  it('sin la fecha del portal es un piso, y sin días no dice nada', () => {
    expect(closedTookLabel(info({ exact: false }), 'autos')).toBe('Se vendió en 12 días o más')
    expect(closedTookLabel(info({ exact: false, days: 0 }), 'autos')).toBe('')
    expect(closedTookLabel(info({ days: null }), 'autos')).toBe('')
  })
  it('una fecha sin hora es ese día en Uruguay, en el idioma del lector', () => {
    expect(closedDay('2026-12-20')).toBe('20 de diciembre')
    expect(closedDay('2026-12-25T01:00:00.000Z')).toBe('24 de diciembre')
    expect(closedDay('2026-12-20', 'fr')).toBe('20 décembre')
    expect(closedDay('')).toBe('')
    expect(closedSinceLabel({ state: 'unlisted' })).toBe('Publicado por última vez:')
  })
  it('lee el bloque que guarda el job, y nada si la fila no está cerrada', () => {
    const block = { state: 'sold', since: '2026-12-20', days: 3, listedExact: true, certain: 1 }
    expect(closedInfo(block)).toEqual({ state: 'sold', since: '2026-12-20', days: 3, exact: true })
    expect(closedInfo({ ...block, state: 'otro' })).toBeNull()
    expect(closedInfo(undefined)).toBeNull()
  })
  it('un aviso que su portal borró no enlaza a ningún lado', () => {
    expect(closedLinkWorks(info())).toBe(true)
    expect(closedLinkWorks(info({ state: 'removed' }))).toBe(false)
    expect(closedLinkWorks(info({ state: 'unlisted' }))).toBe(false)
  })
  it('la vista rápida es la del directorio con qué pasó adelante', () => {
    const view = {
      title: 'Gol',
      facts: [{ label: 'Año', value: '2015' }],
      externalHref: 'https://example.com/1',
      comparables: {},
    } as unknown as QuickViewModel
    const sold = closedQuickView(view, info(), 'autos', 'es')
    expect(sold).toMatchObject({
      priceLabel: 'Pedía',
      comparables: null,
      externalHref: 'https://example.com/1',
    })
    expect(sold.facts.map(fact => fact.value)).toEqual([
      'Vendido',
      '20 de diciembre',
      '12 días',
      '2015',
    ])
    expect(closedQuickView(view, info({ state: 'removed' }), 'autos', 'es').externalHref).toBeNull()
  })
})

describe('los filtros propios', () => {
  const cells: ClosedCell[] = [
    { state: 'sold', ago: '7', took: 'semana', count: 3 },
    { state: 'sold', ago: '30', took: 'mas', count: 2 },
    { state: 'unlisted', ago: '', took: '', count: 10 },
  ]
  const choose = (key: 'cierre' | 'cerrado' | 'demora', raw = {}) =>
    closedChoices(key, { cells, pace: null }, closedScopeOf(raw), 'autos').map(item => item.title)

  it('acepta varios valores, descarta lo que no existe y sin nada queda limpia', () => {
    const scope = closedScopeOf({ cierre: 'retirado,x,vendido', cerrado: '9', demora: 'mes' })
    expect(closedScopeParams(scope)).toEqual({ cierre: 'vendido,retirado', demora: 'mes' })
    expect(closedScopeParams(closedScopeOf({}))).toEqual({})
  })
  it('cada opción cuenta con los otros dos puestos y sin el propio', () => {
    expect(choose('cierre')).toEqual([
      'Vendido (5)',
      'Reservado (0)',
      'Pausado (0)',
      'Ya no está publicado (10)',
    ])
    expect(choose('cierre', { cierre: 'reservado', cerrado: '7' })[0]).toBe('Vendido (3)')
    expect(choose('cerrado')).toEqual([
      'Últimos 7 días (3)',
      'Últimos 15 días (3)',
      'Últimos 30 días (5)',
    ])
    expect(choose('demora', { cierre: 'vendido' })[0]).toBe('Hasta 7 días (3)')
  })
  it('cada filtro puesto es una etiqueta que se quita sola', () => {
    const scope = closedScopeOf({ cierre: 'vendido', cerrado: '15', demora: 'semana' })
    expect(closedScopeChips(scope, 'alquileres')).toEqual([
      { key: 'cierre', label: 'Alquilado' },
      { key: 'cerrado', label: 'Últimos 15 días' },
      { key: 'demora', label: 'Hasta 7 días' },
    ])
  })
  it('dice en cuánto se vende la mitad, desde diez ventas', () => {
    expect(paceOf([1, 2, 3])).toBeNull()
    expect(paceOf([9, 1, 2, 3, 4, 5, 6, 7, 8, 30])).toEqual({ median: 6, of: 10 })
    expect(closedPaceLine({ median: 6, of: 10 }, 'autos')).toBe(
      'La mitad se vendió en 6 días o menos.'
    )
    expect(closedPaceLine({ median: 0, of: 10 }, 'alquileres')).toBe(
      'La mitad se alquiló en un día o menos.'
    )
  })
})

describe('la consulta de un directorio sobre las copias', () => {
  it('saca lo que exige seguir publicado, arriba y dentro de $and, y deja lo demás', () => {
    expect(
      withoutOnSale({
        $and: [{ lastSeen: { $gte: 'x' } }, { unavailable: null }, { kind: 'robot' }],
        freshUntil: { $gte: 'x' },
        suspect: false,
      })
    ).toEqual({ $and: [{}, {}, { kind: 'robot' }], suspect: false })
  })
  it('siempre se queda en los últimos 60 días, o en los que se pidan', () => {
    expect(closedClauses(closedScopeOf({}), NOW)).toEqual([
      { 'closed.since': { $gte: '2026-10-27T12:00:00.000Z' } },
    ])
    expect(
      closedClauses(closedScopeOf({ cierre: 'retirado', cerrado: '7', demora: 'mes,mas' }), NOW)
    ).toEqual([
      { 'closed.since': { $gte: '2026-12-19T12:00:00.000Z' } },
      { 'closed.state': { $in: ['removed', 'unlisted'] } },
      { $or: [{ 'closed.days': { $gte: 8, $lte: 30 } }, { 'closed.days': { $gte: 91 } }] },
    ])
  })
  it('el orden del directorio vale sólo si se eligió: algunos sacan filas', () => {
    const raw = { orden: 'potencia', sort: 'price', tipo: 'robot' }
    expect(rawForDirectory(raw, closedScopeOf({}))).toEqual({ tipo: 'robot' })
    const chosen = closedScopeOf({ ordenCierre: 'directorio' })
    expect(rawForDirectory(raw, chosen)).toBe(raw)
    expect(closedSort(chosen, 'key')).toBeNull()
    expect(Object.keys(closedSort(closedScopeOf({}), 'key')!)).toEqual([
      'closed.certain',
      'closed.since',
      'key',
    ])
  })
  it('toda lectura del cuerpo del directorio lleva las cláusulas', () => {
    const calls: unknown[] = []
    const model = {
      find: (match: unknown) => calls.push(match),
      countDocuments: (match: unknown) => calls.push(match),
      aggregate: (stages: unknown) => calls.push(stages),
    }
    const clauses = [{ 'closed.state': 'sold' }]
    const scoped = scopedModel(model as never, clauses)
    scoped.find({ a: 1, unavailable: null })
    scoped.countDocuments()
    scoped.aggregate([{ $match: { a: 1 } }, { $limit: 1 }])
    scoped.aggregate([{ $group: { _id: null } }])
    expect(calls).toEqual([
      { $and: [{ a: 1 }, ...clauses] },
      { $and: [{}, ...clauses] },
      [{ $match: { $and: [{ a: 1 }, ...clauses] } }, { $limit: 1 }],
      [{ $match: { $and: [{}, ...clauses] } }, { $group: { _id: null } }],
    ])
  })
})

describe('un aviso que su dueño retiró', () => {
  const lists = [
    'cars/vendidos',
    'computadoras/vendidos',
    'cortacesped/vendidos',
    'equipar/productos/vendidos',
    'motos/vendidos',
    'movilidad/productos/vendidos',
    'property-sales/vendidas/index',
    'rentals/alquilados/index',
    'repuestos/vendidos',
  ]
  it.each(lists)('la lista %s dice qué vacía', file => {
    expect(read(`server/api/${file}.get.ts`)).toMatch(
      /\n {4}removed: (REMOVED_\w+|withoutRentalAdvert),/
    )
  })
  it('no queda ninguna foto, enlace ni cita del vendedor', () => {
    expect(REMOVED_CAR).toEqual({
      picture: null,
      pictures: [],
      permalink: '',
      risks: [],
      photoInspection: null,
    })
    expect(REMOVED_MOTO.risks).toEqual([])
    expect(REMOVED_COMPUTER).toEqual({ image: null, url: '', photoRead: null })
    expect(REMOVED_SALE).toEqual({ image: null, url: '', images: [], description: '' })
  })
  it('las fichas vacían lo mismo que las listas', () => {
    expect(read('server/utils/carCatalogRow.ts')).toContain("'removed' && REMOVED_CAR")
    expect(read('server/api/motos/aviso/[key].get.ts')).toContain("'removed' && REMOVED_MOTO")
    expect(read('server/api/computadoras/aviso/[slug].get.ts')).toContain(
      "'removed' && REMOVED_COMPUTER"
    )
    expect(read('server/api/property-sales/ficha/[key].get.ts')).toContain(
      "'removed' && REMOVED_SALE"
    )
  })
})

describe('las páginas', () => {
  it('el directorio no se va por una respuesta que falta después de la primera', () => {
    const ok = { total: 3 }
    const live = { keep: false, filtered: false }
    expect(closedPageState(ok, live)).toBe('ok')
    expect(closedPageState(null, live)).toBe('unavailable')
    expect(closedPageState({ total: 0, status: 'unavailable' }, live)).toBe('unavailable')
    expect(closedPageState(null, { ...live, keep: true })).toBe('ok')
    expect(closedPageState({ total: 0 }, live)).toBe('preparing')
    expect(closedPageState({ total: 0 }, { ...live, filtered: true })).toBe('ok')
  })
  it('hay una por rubro, cuelga de su directorio y existe', () => {
    expect(new Set(CLOSED_PAGES.map(page => page.rubro))).toEqual(new Set(CLOSED_RUBROS))
    for (const page of CLOSED_PAGES) {
      expect(page.path.startsWith(`${page.live}/`)).toBe(true)
      const file = `pages${page.path}.vue`
      expect(existsSync(APP + file), file).toBe(true)
      expect(read(file), file).toContain('<ClosedPage ')
      expect(read(file), file).toContain('definePageMeta({ wide: true })')
      expect(page.description.length, page.key).toBeLessThanOrEqual(155)
    }
    expect(() => closedPage('nada')).toThrow()
  })
  it('cada una sabe qué contar, y ninguna consulta queda pidiendo que siga publicado', async () => {
    for (const page of CLOSED_PAGES) {
      const match = withoutOnSale(await CLOSED_MATCH[page.key]({}))
      expect(JSON.stringify(match), page.key).not.toMatch(/lastSeen|unavailable|freshUntil/)
    }
  })
  it('su enlace compartido conserva los filtros del directorio y los propios', () => {
    expect(
      normalizeSharePath(
        '/cortadoras-de-cesped-uruguay/vendidas?tipo=robot&cierre=vendido&demora=mes&x=1'
      )
    ).toBe('/cortadoras-de-cesped-uruguay/vendidas?cierre=vendido&demora=mes&tipo=robot')
  })
  it('las direcciones viejas del índice van a la página de su rubro', () => {
    expect(closedLegacyTarget({ rubro: 'autos', estado: 'vendido', pagina: '3' })).toEqual({
      path: '/autos-usados-uruguay/vendidos',
      query: { cierre: 'vendido' },
    })
    expect(closedLegacyTarget({ rubro: 'autos,motos' })).toBeNull()
    expect(closedLegacyTarget({})).toBeNull()
  })
})
