import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compileScript, parse } from '@vue/compiler-sfc'
import { describe, expect, it } from 'vitest'
import {
  closedRubroOf,
  MODEL_PREFIX,
  VIEW_DIRECTORIES,
  VIEW_PERIODS as JOB_PERIODS,
  visitDocId as jobDocId,
} from '../../../classes/directoryviews/types'
import {
  isProgram,
  visitDay,
  visitDocId,
  visitItem,
  visitorNetwork,
  visitPrints,
} from '../../server/utils/directoryVisits'
import { mostViewedRow } from '../../server/utils/mostViewed'
import { MOST_VIEWED_SEGMENTS, segmentsOf } from '../../server/utils/mostViewedSegments'
import { closedPageOf } from '../../utils/closedPages'
import { directorioAnalisisVisible, familiaNavRutas } from '../../utils/familiaNav'
import {
  changeLabel,
  interestDays,
  visitsScale,
  interestRatio,
  MOST_VIEWED_PAGES,
  MOST_VIEWED_PATH,
  mostViewedFeed,
  mostViewedOf,
  mostViewedSolid,
  rankOf,
  rowPrice,
  VIEW_PERIODS,
  visitsLabel,
} from '../../utils/mostViewed'
import { sameDestination } from '../../utils/outboundExit'
import { normalizeSharePath } from '../../utils/sharedLinks'

// docs/app/MAS_VISTOS.md. The app counts and draws; `sync_directory_views.ts` ranks. What the two
// repeat is compared here, because nothing else would notice them drifting apart.
const pageFile = (path: string) => fileURLToPath(new URL(`../../pages${path}`, import.meta.url))

describe('the job and the site agree', () => {
  it('on the directories and the periods', () => {
    expect(MOST_VIEWED_PAGES.map(page => page.key).sort()).toEqual([...VIEW_DIRECTORIES].sort())
    expect([...VIEW_PERIODS]).toEqual([...JOB_PERIODS])
  })
  it('on the id of an item and a day', () => {
    expect(visitDocId('autos', '2026-12-26', 'MLU-1')).toBe(
      jobDocId('autos', '2026-12-26', 'MLU-1')
    )
  })
  it('on the prefix of a model', () => {
    const scooters = MOST_VIEWED_PAGES.find(page => page.key === 'monopatines')!
    expect(scooters.itemPath(`${MODEL_PREFIX}xiaomi-4`)).toBe(
      '/monopatines-electricos-uruguay/xiaomi-4'
    )
    expect(scooters.itemPath('MLU123')).toBeNull()
  })
  // The job's sources open the database, which the app's tests do not install: they are read as text.
  const sources = readFileSync(
    fileURLToPath(new URL('../../../classes/directoryviews/sources.ts', import.meta.url)),
    'utf8'
  )
  it.each(MOST_VIEWED_PAGES.map(page => page.key))('on what %s compares', key => {
    const from = sources.indexOf(`\n  ${key}: `)
    expect(from).toBeGreaterThan(0)
    const own = sources.slice(
      from,
      sources.slice(from + 1).search(/\n(?: {2}\w+: |\};)/) + from + 1
    )
    // `retail` adds the brand and the condition to every shop directory.
    const shared = /retail\(|mobility\(/.test(own) ? ['marca', 'estado'] : []
    for (const dim of Object.keys(MOST_VIEWED_SEGMENTS[key]))
      expect(shared.includes(dim) || own.includes(` ${dim}: `), `${key} ${dim}`).toBe(true)
  })
})

describe('the registry', () => {
  it.each(MOST_VIEWED_PAGES.map(page => [page.path, page] as const))(
    '%s is a page',
    (path, page) => {
      const source = readFileSync(pageFile(`${path}.vue`), 'utf8')
      expect(source).toContain(`directory="${page.key}"`)
      expect(
        existsSync(pageFile(`${page.live}.vue`)) || existsSync(pageFile(`${page.live}/index.vue`))
      ).toBe(true)
      expect(normalizeSharePath(path)).toBe(path)
      expect(mostViewedOf(page.live)?.key).toBe(page.key)
    }
  )
  it('has an index', () => {
    expect(existsSync(pageFile(`${MOST_VIEWED_PATH}.vue`))).toBe(true)
  })
  it.each(MOST_VIEWED_PAGES.map(page => page.live))('%s leads to its ranking', live => {
    const target = mostViewedOf(live)!.path
    const links = [
      ...familiaNavRutas(live),
      ...(directorioAnalisisVisible(live)?.links ?? []).map(link => link.to),
    ]
    expect(links).toContain(target)
  })
})

describe('a filter of «Qué se mira más» opens the directory with it', () => {
  const VALUES = ['0-5000', '50000-', 'Montevideo|Pocitos', 'suv', '4', '2', 'new']
  // Read by the directory, but not part of what a shared link keeps: the brand of a part becomes its
  // route (composables/useCarPartsDirectory.ts); utils/emprendimientos.ts reads the other two.
  const ALSO: Record<string, string[]> = {
    repuestos: ['marca'],
    emprendimientos: ['rubro', 'depto'],
  }
  it.each(MOST_VIEWED_PAGES.map(page => page.key))('%s', key => {
    const { live } = MOST_VIEWED_PAGES.find(page => page.key === key)!
    for (const segment of Object.values(MOST_VIEWED_SEGMENTS[key]))
      for (const value of VALUES) {
        const query = segment.query?.(value)
        // A zone needs its two halves.
        if (!query || Object.values(query).some(item => !item)) continue
        const kept = new URL(
          normalizeSharePath(`${live}?${new URLSearchParams(query)}`)!,
          'https://x.uy'
        ).searchParams
        for (const name of Object.keys(query))
          expect(kept.has(name) || ALSO[key]?.includes(name), `${key}: ${name}`).toBe(true)
      }
  })
  it('drops a value without a name and a group of one', () => {
    const row = { visits: 10, visitsPct: 50, listedPct: 20 }
    const stored = [
      {
        dim: 'marca',
        rows: [
          { ...row, value: 'fiat', label: 'Fiat' },
          { ...row, value: 'x' },
          { ...row, value: 'byd', label: 'BYD' },
        ],
      },
      { dim: 'precio', rows: [{ ...row, value: '0-5000' }] },
    ]
    expect(segmentsOf('autos', stored)).toEqual([
      {
        dim: 'marca',
        title: 'Marca',
        rows: [
          { ...row, label: 'Fiat', query: { brand: 'fiat' } },
          { ...row, label: 'BYD', query: { brand: 'byd' } },
        ],
      },
    ])
  })
})

describe('an advert that is no longer on offer', () => {
  const stored = {
    id: 'fb-1',
    title: 'Notebook Lenovo',
    image: null,
    price: 200,
    currency: 'USD' as const,
    facts: [],
    url: 'https://www.facebook.com/marketplace/item/1/',
  }
  it('keeps its page and says what became of it', () => {
    const block = { state: 'sold', since: '2026-12-24T10:00:00.000Z', days: 12, listedExact: true }
    expect(mostViewedRow('computadoras', { ...stored, closed: block })).toEqual({
      ...stored,
      path: '/computadoras-usadas-uruguay/aviso/fb-1',
      closed: { state: 'sold', since: block.since, days: 12, exact: true },
    })
    expect(mostViewedRow('computadoras', stored)).not.toHaveProperty('closed')
    // A state this version does not know is not a sale.
    expect(
      mostViewedRow('computadoras', { ...stored, closed: { ...block, state: 'x' } })
    ).not.toHaveProperty('closed')
  })
  it('is told with the words of its directory, and only where adverts close', () => {
    for (const directory of VIEW_DIRECTORIES)
      expect(closedPageOf(directory)?.rubro ?? null, directory).toBe(closedRubroOf(directory))
  })
})

describe('the figures', () => {
  it('ranks by visits, ties share the place', () => {
    const scale = [
      [9, 1],
      [5, 2],
      [3, 4],
      [1, 10],
    ] as const
    expect(rankOf(9, scale)).toEqual({ rank: 1, ranked: 17 })
    expect(rankOf(5, scale)).toEqual({ rank: 2, ranked: 17 })
    expect(rankOf(3, scale)).toEqual({ rank: 4, ranked: 17 })
    // Visits counted after the hourly scale: between two steps.
    expect(rankOf(4, scale)).toEqual({ rank: 4, ranked: 17 })
    expect(rankOf(2, scale)).toEqual({ rank: null, ranked: null })
    expect(rankOf(20, [])).toEqual({ rank: null, ranked: null })
  })
  it('says how much more something is looked at than offered', () => {
    expect(interestRatio({ visitsPct: 18, listedPct: 6 })).toBe('3 veces más interés que oferta')
    expect(interestRatio({ visitsPct: 10, listedPct: 10 })).toBe('')
    expect(interestRatio({ visitsPct: 3, listedPct: 10 })).toBe('Menos interés que oferta')
    expect(interestRatio({ visitsPct: 3, listedPct: 0 })).toBe('')
  })
  it('compares only what it can', () => {
    expect(changeLabel(12, 8)).toBe('4 más que antes')
    expect(changeLabel(8, 12)).toBe('4 menos que antes')
    expect(changeLabel(8, 8)).toBe('')
    expect(changeLabel(8, null)).toBe('')
  })
  it('names one visit and a price', () => {
    expect(visitsLabel(1)).toBe('1 visita')
    expect(visitsLabel(1200)).toBe('1.200 visitas')
    expect(rowPrice({ price: 12500, currency: 'USD' })).toBe('US$ 12.500')
    expect(rowPrice({ price: 9990, currency: 'UYU', priceFrom: true })).toBe('Desde $ 9.990')
    expect(rowPrice({ price: null, currency: 'UYU' })).toBe('')
  })
  it('keeps thirty days, today last, in the time of Montevideo', () => {
    const empty = interestDays([], null)
    expect(empty).toHaveLength(30)
    expect(empty.every(item => item.visits === 0)).toBe(true)
    // 01:00 UTC is still the day before in Uruguay.
    const days = interestDays(
      Array.from({ length: 30 }, (_, index) => index),
      '2026-12-27T01:00:00.000Z'
    )
    expect(days.at(-1)).toEqual({ day: '2026-12-26', visits: 29 })
    expect(days[0]!.day).toBe('2026-11-27')
    expect(visitDay(new Date('2026-12-27T01:00:00.000Z'))).toBe('2026-12-26')
  })
  it('scales the chart to a round figure, and one visit never fills it', () => {
    expect(visitsScale([])).toBe(5)
    expect(visitsScale([0, 2])).toBe(5)
    const highest = [6, 7, 10, 12, 21, 50, 51, 100, 103, 1_234]
    expect(highest.map(visits => visitsScale([0, visits]))).toEqual([
      6, 8, 10, 15, 30, 50, 60, 100, 150, 1_500,
    ])
  })
  it('is offered to a search engine only with ten items', () => {
    const top = Array.from({ length: 10 }, (_, index) => ({
      id: String(index),
      visits: 1,
      exits: 0,
      before: null,
    }))
    const answer = (count: number) => ({
      status: 'ok' as const,
      periods: [
        {
          days: 30 as const,
          visits: 1,
          items: 1,
          exits: 0,
          segments: [],
          top: top.slice(0, count),
        },
      ],
    })
    expect(mostViewedSolid({ indexed: true }, answer(10))).toBe(true)
    expect(mostViewedSolid({ indexed: true }, answer(9))).toBe(false)
    expect(mostViewedSolid({ indexed: false }, answer(10))).toBe(false)
    expect(mostViewedSolid({ indexed: true }, null)).toBe(false)
  })
})

// The block is also what counts the visit: a condition on a name that does not exist is always false,
// and nothing else would notice (rentals' quick view, 2026-12-26).
describe('the block of each item', () => {
  const app = fileURLToPath(new URL('../..', import.meta.url))
  const files = ['components', 'pages'].flatMap(dir =>
    readdirSync(join(app, dir), { recursive: true, encoding: 'utf8' })
      .filter(file => file.endsWith('.vue') && !file.endsWith('Interest.vue'))
      .map(file => join(app, dir, file))
      .filter(file => readFileSync(file, 'utf8').includes('<DirectoryInterest'))
  )
  it('is in every page of an item and in the four quick views', () => {
    expect(files.length).toBe(19)
  })
  it.each(files.map(file => [file.slice(app.length).replace(/\\/g, '/'), file]))(
    '%s shows it under a condition that exists',
    (_, file) => {
      const source = readFileSync(file, 'utf8')
      const tag = /<DirectoryInterest[\s\S]*?\/>/.exec(source)![0]
      const condition = /v-if="([^"]+)"/.exec(tag)?.[1] ?? ''
      const { descriptor } = parse(source, { filename: file })
      const known = compileScript(descriptor, { id: 'x' }).bindings ?? {}
      for (const name of condition.match(/(?<![.\w'])[a-z_$][\w$]*/gi) ?? [])
        if (name !== 'null') expect(Object.keys(known), condition).toContain(name)
    }
  )
})

describe('what counts as a visit', () => {
  it('knows the list of each quick view', () => {
    expect(mostViewedFeed('ventas', {})).toBe('viviendas')
    expect(mostViewedFeed('autos', { condition: 'used' })).toBe('autos')
    expect(mostViewedFeed('autos', { condition: 'new' })).toBeNull()
    expect(mostViewedFeed('solar', {})).toBeNull()
  })
  it('takes the id of any catalog and nothing else', () => {
    for (const id of ['infocasas-123', 'fb:99', 'modelo:xiaomi-4', 'tienda.uy', 'ñandú'])
      expect(visitItem(id)).toBe(id)
    for (const id of ['', 'a b', '$ne', { $ne: 1 }, null, 'x'.repeat(121), 'a\u0000b'])
      expect(visitItem(id)).toBeNull()
  })
  it('leaves programs out', () => {
    expect(isProgram('')).toBe(true)
    expect(isProgram('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true)
    expect(isProgram('Mozilla/5.0 (Linux; Android 14) Chrome/140 Mobile Safari/537.36')).toBe(false)
  })
  it('one person leaves prints that cannot be joined across items, days or kinds', () => {
    const visit = {
      day: '2026-12-26',
      network: '192.0.2.1',
      userAgent: 'A',
      directory: 'autos',
      item: '1',
      kind: 'visita',
    }
    const base = visitPrints('secret', visit)
    expect(visitPrints('secret', visit)).toEqual(base)
    for (const change of [
      { day: '2026-12-27' },
      { item: '2' },
      { directory: 'motos' },
      { kind: 'salida' },
      { network: '192.0.2.2' },
    ]) {
      const other = visitPrints('secret', { ...visit, ...change })
      expect(other.address).not.toBe(base.address)
      expect(other.browser).not.toBe(base.browser)
    }
    const neighbour = visitPrints('secret', { ...visit, userAgent: 'B' })
    expect(neighbour.address).toBe(base.address)
    expect(neighbour.browser).not.toBe(base.browser)
    expect(JSON.stringify(base)).not.toContain('192.0.2.1')
  })
  it('believes an address only when Cloudflare delivered it', () => {
    expect(visitorNetwork('192.0.2.1', '192.0.2.1')).toBe('192.0.2.1')
    // Straight to the server with an invented address: nginx wrote the real one.
    expect(visitorNetwork('198.51.100.9', '192.0.2.1')).toBeNull()
    expect(visitorNetwork(undefined, '192.0.2.1')).toBeNull()
    expect(visitorNetwork('192.0.2.1', undefined)).toBeNull()
    // A home has a whole /64: another address of it is the same home.
    const home = visitorNetwork('2001:db8:1:2::1', '2001:db8:1:2::1')
    expect(home).toBeTruthy()
    expect(visitorNetwork('2001:db8:1:2:aa::9', '2001:db8:1:2:aa::9')).toBe(home)
  })
  it('follows a link to the advert whatever its query', () => {
    expect(sameDestination('https://www.x.uy/a/1/?utm=2#b', 'https://x.uy/a/1')).toBe(true)
    expect(sameDestination('https://x.uy/a/1', 'https://x.uy/a/2')).toBe(false)
    expect(sameDestination('nope', 'nope')).toBe(false)
  })
})
