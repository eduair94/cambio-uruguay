import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
// In the APP suite on purpose: the root one cannot load a file of app/ (equiparMirrorParity.test.ts).
import { zoneKey } from '../../../classes/terrenos/zones'
import {
  LAND_FRESH_DAYS,
  LAND_KINDS,
  LAND_REASONS,
  LAND_LEVELS,
  LAND_SEA,
  LAND_SOILS,
  LAND_SOURCES,
  landNormalizeQuery,
  landValidKey,
} from '../../utils/land'
import {
  LAND_CONDITION_TEXT,
  LAND_FLOOD_TEXT,
  LAND_REASON_TEXT,
  LAND_SPREAD_SHOWN,
} from '../../utils/landText'
import { landCardOf, landListingOf } from './helpers/landRows'

const read = (path: string) => readFileSync(join(__dirname, '../..', path), 'utf8')
const JOB = read('../classes/terrenos/types.ts')
const APP = read('utils/land.ts')

/** The words of a union: `type LandKind = 'terreno' | 'chacra'`. */
function union(source: string, name: string): string[] {
  const body = new RegExp(`export type ${name} =([^;\\n]+)`).exec(source)
  expect(body, `no type ${name}`).not.toBeNull()
  return [...body![1]!.matchAll(/["']([^"']+)["']/g)].map(match => match[1]!).sort()
}
/** The fields of an interface at its first level, with the type of each one, however it is written. */
function fields(source: string, name: string): Map<string, string> {
  const start = source.search(new RegExp(`export interface ${name}\\b`))
  expect(start, `no interface ${name}`).toBeGreaterThan(-1)
  const text = source
    .slice(source.indexOf('{', start) + 1)
    .replace(/\/\*\*[\s\S]*?\*\/|\/\/.*/g, '')
  const found = new Map<string, string>()
  let depth = 0
  let line = ''
  for (const letter of text) {
    if ('{(<['.includes(letter)) depth++
    if ('})>]'.includes(letter) && --depth < 0) break
    if (depth === 0 && (letter === ';' || letter === '\n')) {
      const [, key, type] = /^(\w+)\??:(.+)$/s.exec(line.trim()) ?? []
      if (key) found.set(key, type!.replace(/["']/g, "'").replace(/\s+/g, ' ').trim())
      line = ''
    } else line += letter
  }
  return found
}

describe('the land of the app and the land of the job', () => {
  it.each(['LandKind', 'LandSource', 'LandSeaBand', 'LandCondition'])(
    '%s has the same values',
    name => {
      expect(union(APP, name)).toEqual(union(JOB, name))
    }
  )
  it.each(['LandSoilCategory', 'LandFlood', 'LandReason'])('%s has the same values', name => {
    expect(union(APP, name)).toEqual(union(JOB, name))
  })

  it('names every value the job can write', () => {
    const ids = (options: ReadonlyArray<{ id: string }>) => options.map(({ id }) => id).sort()
    expect(ids(LAND_KINDS)).toEqual(union(JOB, 'LandKind'))
    expect(ids(LAND_SOURCES)).toEqual(union(JOB, 'LandSource'))
    expect(ids(LAND_SOILS)).toEqual(union(JOB, 'LandSoilCategory'))
    expect(LAND_REASONS.map(({ reason }) => reason).sort()).toEqual(union(JOB, 'LandReason'))
    expect([...LAND_SEA.at(-1)!.bands].sort()).toEqual(union(JOB, 'LandSeaBand'))
    expect(Object.keys(LAND_CONDITION_TEXT).sort()).toEqual(union(JOB, 'LandCondition'))
    expect(Object.keys(LAND_FLOOD_TEXT).sort()).toEqual(union(JOB, 'LandFlood'))
    expect(Object.keys(LAND_REASON_TEXT).sort()).toEqual(union(JOB, 'LandReason'))
    expect(fields(JOB, 'LandOpportunity').get('level')).toBe(
      LAND_LEVELS.map(({ id }) => `'${id}'`).join(' | ')
    )
  })

  it.each(['LandPrice', 'LandArea', 'LandGrowth', 'LandSoil', 'LandOpportunity'])(
    '%s has the same fields',
    name => {
      expect(fields(JOB, name).size).toBeGreaterThan(1)
      expect(fields(APP, name)).toEqual(fields(JOB, name))
    }
  )

  it('knows every fact, comparison and rent figure of the job', () => {
    const keys = (source: string, name: string) => [...fields(source, name).keys()].sort()
    expect(keys(APP, 'LandFacts')).toEqual(keys(JOB, 'LandFacts'))
    expect(keys(APP, 'LandRentCase')).toEqual(keys(JOB, 'LandRentCase'))
    // Which places and adverts it compared with stays in the server.
    expect([...keys(APP, 'LandComparison'), 'keys', 'places'].sort()).toEqual(
      keys(JOB, 'LandComparison')
    )
    expect([...fields(APP, 'LandZone').keys()]).toEqual([
      ...fields(read('../classes/terrenos/catalog.ts'), 'LandZone').keys(),
    ])
  })

  it('publishes every fact, and every field of a row but the ones kept in', () => {
    const row = [...fields(JOB, 'LandRow').keys()]
    const kept = ['rank', 'agency', 'ownerDirect']
    const listing = landListingOf()
    expect(row.filter(key => !(key in listing)).sort()).toEqual([...kept].sort())
    expect(Object.keys(landCardOf().facts).sort()).toEqual(
      [...fields(JOB, 'LandFacts').keys()].sort()
    )
  })

  it('stops offering an advert, and showing a percentage, where the job does', () => {
    const days = /LAND_FRESH_DAYS = (\d+)/.exec(read('../classes/terrenos/project.ts'))
    expect(LAND_FRESH_DAYS).toBe(Number(days![1]))
    const spread = /compare\.spread <= (0\.\d+)/.exec(read('../classes/terrenos/verdict.ts'))
    expect(LAND_SPREAD_SHOWN).toBe(Number(spread![1]))
  })

  it('accepts in an address every place and advert the job names', () => {
    for (const [department, place] of [
      ['Río Negro', 'Nuevo Berlín'],
      ['Treinta y Tres', 'La Charqueada (Gral. Enrique Martínez)'],
      ['Rocha', 'Dieciocho de Julio (RO)'],
      ['Montevideo', 'Punta Carretas / Villa Biarritz'],
      ['Colonia', 'Km 110'],
    ]) {
      const zona = zoneKey(department!, place!)!
      expect(landNormalizeQuery({ zona, departamento: department }).zona, zona).toBe(zona)
    }
    expect(landValidKey('casasweb-cw258856')).toBe(true)
  })
})
