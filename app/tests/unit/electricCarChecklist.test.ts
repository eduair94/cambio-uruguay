import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checklistIds } from '../../utils/checklist'
import {
  ADAC_BATTERY_HEALTH,
  checkBattery,
  ELECTRIC_CAR_CHECKLIST_SOURCES,
  EV_CHECKLIST,
  evChecklistFor,
  evTiles,
} from '../../utils/electricCarChecklist'
import { evChecklistLocation, parseEvCheckCondition } from '../../utils/electricCarChecklistLink'

describe('/que-revisar-al-comprar-un-auto-electrico-uruguay', () => {
  it('cita sus fuentes por https y sin repetir', () => {
    const urls = ELECTRIC_CAR_CHECKLIST_SOURCES.map(source => source.url)
    for (const url of urls) expect(url).toMatch(/^https:/)
    expect(new Set(urls).size).toBe(urls.length)
  })
})

describe('la lista', () => {
  it('tiene un id por cosa, porque el id es lo que guarda el navegador', () => {
    const ids = checklistIds(EV_CHECKLIST)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('muestra a cada uno lo suyo, y entre las dos está todo', () => {
    const used = checklistIds(evChecklistFor('usado'))
    const brandNew = checklistIds(evChecklistFor('0km'))
    expect(used).toContain('soh')
    expect(brandNew).not.toContain('soh')
    expect(brandNew).toContain('precio-final')
    expect(used).not.toContain('precio-final')
    expect(new Set([...used, ...brandNew])).toEqual(new Set(checklistIds(EV_CHECKLIST)))
    for (const condition of ['usado', '0km'] as const)
      for (const group of evChecklistFor(condition)) expect(group.items.length).toBeGreaterThan(1)
  })

  it('enlaza a páginas que existen', () => {
    for (const { link } of EV_CHECKLIST.flatMap(group => group.items)) {
      if (!link || link.to.startsWith('https:')) continue
      const path = link.to.split('#')[0]!
      const files = [`pages${path}.vue`, `contenido${path}.json`]
      expect(files.some(existsSync), link.to).toBe(true)
    }
  })

  it('la dirección dice qué auto es, y el usado es la de siempre', () => {
    for (const condition of ['usado', '0km'] as const)
      expect(parseEvCheckCondition(evChecklistLocation(condition).query.auto)).toBe(condition)
    expect(evChecklistLocation('usado').query).toEqual({})
    expect(parseEvCheckCondition('cualquiera')).toBe('usado')
  })
})

describe('la salud de la batería contra los kilómetros', () => {
  it('respeta los cuatro valores de ADAC', () => {
    for (const { km, soh } of ADAC_BATTERY_HEALTH) {
      expect(checkBattery(km, soh)).toEqual({ verdict: 'bien', expected: soh })
      expect(checkBattery(km, soh - 1)).toEqual({ verdict: 'bajo', expected: soh })
    }
  })

  it('entre dos valores va en línea recta', () => {
    expect(checkBattery(75_000, 90)).toEqual({ verdict: 'bien', expected: 90 })
    expect(checkBattery(75_000, 89)).toEqual({ verdict: 'bajo', expected: 90 })
  })

  it('no se contradice: el mínimo que muestra siempre alcanza', () => {
    for (let km = 50_000; km <= 200_000; km += 1_000) {
      const { expected } = checkBattery(km, 100)!
      expect(checkBattery(km, expected), `${km} km`).toEqual({ verdict: 'bien', expected })
      expect(checkBattery(km, expected! - 1)?.verdict, `${km} km`).toBe('bajo')
    }
  })

  it('fuera de la tabla no inventa una referencia', () => {
    expect(checkBattery(20_000, 97)).toEqual({ verdict: 'sin-referencia', expected: null })
    expect(checkBattery(20_000, 90)).toEqual({ verdict: 'bajo', expected: null })
    expect(checkBattery(250_000, 75)).toEqual({ verdict: 'sin-referencia', expected: null })
    expect(checkBattery(250_000, 82)).toEqual({ verdict: 'bien', expected: null })
  })

  it('no contesta con un dato que falta o que no puede ser', () => {
    for (const [km, soh] of [
      [null, 90],
      [60_000, null],
      [60_000, 0],
      [60_000, 120],
      [-1, 90],
    ] as const)
      expect(checkBattery(km, soh)).toBeNull()
  })
})

describe('los autos en venta', () => {
  const car = (key: string, marketSlug: string, extra = {}) => ({
    key,
    marketSlug,
    title: `Auto ${key}`,
    year: 2025,
    km: 12_000,
    priceUsd: 20_000,
    picture: `https://http2.mlstatic.com/${key}.webp`,
    ...extra,
  })
  const link = (path: string) => `/pt${path}`

  it('muestra un aviso por modelo, con foto, y cierra la fila', () => {
    const cars = [
      car('a', 'm1'),
      car('b', 'm1'),
      car('c', 'm2', { picture: null }),
      ...['m3', 'm4', 'm5', 'm6'].map(slug => car(slug, slug)),
    ]
    const tiles = evTiles(cars, link)
    expect(tiles.map(tile => tile.key)).toEqual(['a', 'm3', 'm4', 'm5'])
    expect(tiles[0]!.href).toBe('/pt/autos-usados-uruguay/a')
  })

  it('una entrega publicada como precio deja el lugar al aviso siguiente', () => {
    const cars = ['seagull', '3', '4', '5'].map(slug => car(slug, slug, { priceUsd: 16_000 }))
    const deposit = car('entrega', 'seagull', { priceUsd: 6_000 })
    expect(evTiles([deposit, ...cars], link)[0]!.key).toBe('seagull')
  })

  it('un usado sin kilómetros no es un 0 km', () => {
    const notes = (extra: object) =>
      evTiles(
        ['1', '2', '3', '4'].map(slug => car(slug, slug, { km: null, ...extra })),
        link
      )[0]!.note
    expect(notes({})).toBe('km no informado')
    expect(notes({ condition: 'new' })).toBe('0 km')
  })
})
